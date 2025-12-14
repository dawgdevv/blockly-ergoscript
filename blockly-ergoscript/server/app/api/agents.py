"""
Agents API routes.

Handles interactions with Builder and Tutor agents using shared RAG knowledge base.
"""
import re
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, Literal, List, Dict, Any

from app.services.rag_service import rag_service

router = APIRouter()


# ============ Request/Response Models ============

class AgentMessage(BaseModel):
    """Model for agent messages."""
    sender: Literal["Builder", "Tutor"]
    message: str
    type: Literal["info", "success", "error"]


class TutorRequest(BaseModel):
    """Request for Tutor agent."""
    query: str
    error_code: Optional[str] = None
    error_message: Optional[str] = None
    script: Optional[str] = None
    context: Optional[str] = None


class TutorResponse(BaseModel):
    """Response from Tutor agent."""
    explanation: str
    suggestions: List[str]
    related_concepts: List[str]
    sources: List[str] = []
    confidence: float = 0.8


class BuilderRequest(BaseModel):
    """Request for Builder agent code generation."""
    query: str
    blocks: Optional[List[Dict[str, Any]]] = None
    target_format: str = "ergoscript"
    difficulty: str = "intermediate"


class BuilderResponse(BaseModel):
    """Response from Builder agent."""
    code: str
    explanation: str
    warnings: List[str]
    sources: List[str] = []
    confidence: float = 0.8


class ExplainRequest(BaseModel):
    """Request to explain ErgoScript code."""
    code: str


class ExplainResponse(BaseModel):
    """Response with code explanation."""
    explanation: str
    concepts: List[str]
    sources: List[str]


class QuestionRequest(BaseModel):
    """Request for general question."""
    question: str


class QuestionResponse(BaseModel):
    """Response to general question."""
    answer: str
    sources: List[str]
    confidence: float


class SearchRequest(BaseModel):
    """Request for knowledge base search."""
    query: str
    k: int = 5


class SearchResponse(BaseModel):
    """Response with search results."""
    results: List[Dict[str, Any]]
    count: int


# Error explanations for the Tutor agent (fallback when RAG not available)
ERROR_EXPLANATIONS = {
    "signature_mismatch": {
        "explanation": "The signature provided doesn't match the public key required by the contract. This means the person trying to spend the funds is not the authorized owner.",
        "suggestions": [
            "Verify you're using the correct wallet to sign",
            "Check if the public key in your 'Public Key' block matches your wallet's public key",
            "Make sure the wallet is connected to the correct network (testnet/mainnet)"
        ],
        "related_concepts": ["Digital Signatures", "Public Key Cryptography", "proveDlog"]
    },
    "timelock_not_met": {
        "explanation": "The contract has a time-based condition that hasn't been satisfied yet. ErgoScript uses blockchain height (number of blocks) to measure time.",
        "suggestions": [
            "Wait for more blocks to be mined",
            "Check the HEIGHT value in your timelock block",
            "Each block takes approximately 2 minutes on average"
        ],
        "related_concepts": ["Timelocks", "Block Height", "Conditional Spending"]
    },
    "script_false": {
        "explanation": "The contract's main condition evaluated to 'false'. This is a general failure meaning the spending conditions weren't met.",
        "suggestions": [
            "Review all conditions in your contract",
            "Use the simulation with different inputs to understand which condition failed",
            "Break down complex logic into smaller pieces"
        ],
        "related_concepts": ["Boolean Logic", "AND/OR Operations", "sigmaProp"]
    }
}


# Simple code templates for common patterns (block-compatible)
SIMPLE_CODE_TEMPLATES = {
    "single_signature": {
        "code": 'sigmaProp(PK("YOUR_PUBLIC_KEY"))',
        "explanation": "Simple single signature - only the owner can spend",
        "keywords": ["single", "signature", "simple", "basic", "one key", "owner"]
    },
    "multisig_2of3": {
        "code": 'sigmaProp(atLeast(2, Coll(PK("pk1"), PK("pk2"), PK("pk3"))))',
        "explanation": "2-of-3 multisig - any 2 of 3 parties must sign",
        "keywords": ["multisig", "multi-sig", "2 of 3", "threshold", "multiple signatures"]
    },
    "multisig_2of2": {
        "code": 'sigmaProp(PK("pk1") && PK("pk2"))',
        "explanation": "2-of-2 multisig - both parties must sign (AND)",
        "keywords": ["2 of 2", "both", "and", "joint"]
    },
    "either_party": {
        "code": 'sigmaProp(PK("pk1") || PK("pk2"))',
        "explanation": "Either party can spend (OR condition)",
        "keywords": ["either", "or", "any one", "alternative"]
    },
    "timelock_simple": {
        "code": 'sigmaProp(if (HEIGHT <= 100000L) { PK("owner") } else { PK("beneficiary") })',
        "explanation": "Timelock - owner controls until block height, then beneficiary",
        "keywords": ["timelock", "time", "deadline", "expires", "after", "before", "height"]
    },
    "timelock_refund": {
        "code": 'sigmaProp(PK("recipient") || (HEIGHT > 100000L && PK("sender")))',
        "explanation": "Recipient can spend anytime, sender can refund after deadline",
        "keywords": ["refund", "escrow", "timeout", "cancel"]
    },
    "value_check": {
        "code": 'sigmaProp(SELF.value >= 1000000L && PK("owner"))',
        "explanation": "Requires minimum value in box plus owner signature",
        "keywords": ["value", "amount", "minimum", "erg", "nanoerg"]
    }
}


def _get_simple_template(query: str) -> Optional[Dict[str, str]]:
    """Try to match query to a simple template."""
    query_lower = query.lower()
    
    best_match = None
    best_score = 0
    
    for template_name, template in SIMPLE_CODE_TEMPLATES.items():
        score = sum(1 for kw in template["keywords"] if kw in query_lower)
        if score > best_score:
            best_score = score
            best_match = template
    
    return best_match if best_score >= 2 else None


# ============ Helper Functions ============

def _fallback_tutor_response(request: TutorRequest) -> TutorResponse:
    """Fallback rule-based response when RAG is not available."""
    error_type = "script_false"
    
    if request.error_message:
        msg_lower = request.error_message.lower()
        if "signature" in msg_lower or "provedlog" in msg_lower:
            error_type = "signature_mismatch"
        elif "height" in msg_lower or "time" in msg_lower:
            error_type = "timelock_not_met"
    
    if request.error_code and request.error_code in ERROR_EXPLANATIONS:
        error_type = request.error_code
    
    data = ERROR_EXPLANATIONS.get(error_type, ERROR_EXPLANATIONS["script_false"])
    
    return TutorResponse(
        explanation=data["explanation"],
        suggestions=data["suggestions"],
        related_concepts=data["related_concepts"],
        sources=["built-in"],
        confidence=0.8
    )


def _parse_tutor_response(content: str) -> tuple:
    """Parse RAG response into structured tutor format."""
    explanation = content
    suggestions = []
    concepts = []
    
    lines = content.split('\n')
    current_section = "explanation"
    explanation_lines = []
    
    for line in lines:
        line_lower = line.lower().strip()
        
        if 'suggestion' in line_lower or 'fix' in line_lower:
            current_section = "suggestions"
        elif 'concept' in line_lower or 'related' in line_lower:
            current_section = "concepts"
        elif current_section == "explanation":
            explanation_lines.append(line)
        elif current_section == "suggestions":
            if line.strip().startswith(('-', '*', '•', '1', '2', '3', '4', '5')):
                suggestions.append(line.strip().lstrip('-*•0123456789. '))
        elif current_section == "concepts":
            if line.strip().startswith(('-', '*', '•', '1', '2', '3', '4', '5')):
                concepts.append(line.strip().lstrip('-*•0123456789. '))
    
    if explanation_lines:
        explanation = '\n'.join(explanation_lines).strip()
    
    if not suggestions:
        suggestions = ["Review the documentation for more details"]
    if not concepts:
        concepts = _extract_concepts(content)
    
    return explanation, suggestions[:5], concepts[:5]


def _parse_builder_response(content: str) -> tuple:
    """Parse RAG response into code, explanation, and warnings."""
    code = ""
    explanation = content
    warnings = []
    
    lines = content.split('\n')
    in_code = False
    code_lines = []
    explanation_lines = []
    
    for line in lines:
        if line.strip().startswith('```'):
            if in_code:
                code = '\n'.join(code_lines)
                code_lines = []
            in_code = not in_code
        elif in_code:
            code_lines.append(line)
        else:
            explanation_lines.append(line)
            if 'warning' in line.lower() or 'security' in line.lower():
                warnings.append(line.strip())
    
    if explanation_lines:
        explanation = '\n'.join(explanation_lines).strip()
    
    # Validate and warn about unsupported constructs
    code, validation_warnings = _validate_block_compatible_code(code)
    warnings.extend(validation_warnings)
    
    return code, explanation, warnings[:5]


def _validate_block_compatible_code(code: str) -> tuple:
    """
    Validate that generated code only uses block-compatible constructs.
    Returns (possibly simplified code, list of warnings).
    """
    warnings = []
    
    # Patterns that are NOT supported by blocks
    unsupported_patterns = [
        (r'\.exists\s*\(', 'collection .exists() not supported'),
        (r'\.forall\s*\(', 'collection .forall() not supported'),
        (r'\.filter\s*\(', 'collection .filter() not supported'),
        (r'\.map\s*\(', 'collection .map() not supported'),
        (r'\.fold\s*\(', 'collection .fold() not supported'),
        (r'\bINPUTS\b', 'INPUTS collection not fully supported'),
        (r'\bOUTPUTS\b', 'OUTPUTS collection not fully supported'),
        (r'\.R[4-9]\[', 'Register access (R4-R9) not supported'),
        (r'\.tokens', 'Token access not supported'),
        (r'\bgetVar\b', 'getVar not supported'),
        (r'\bdef\s+', 'Function definitions not supported'),
        (r'\bblake2b256\b', 'blake2b256 hash not supported'),
        (r'\bsha256\b', 'sha256 hash not supported'),
        (r'CONTEXT\.dataInputs', 'Data inputs not supported'),
    ]
    
    import re
    for pattern, warning_msg in unsupported_patterns:
        if re.search(pattern, code):
            warnings.append(f"⚠️ {warning_msg} - code may not render correctly")
    
    return code, warnings


def _extract_concepts(content: str) -> List[str]:
    """Extract ErgoScript concepts from text."""
    CONCEPTS = [
        "SELF", "INPUTS", "OUTPUTS", "HEIGHT", "CONTEXT",
        "SigmaProp", "sigmaProp", "proveDlog", "atLeast",
        "Box", "tokens", "registers", "fold", "filter", "map",
        "blake2b256", "sha256", "public key", "signature", "multisig",
        "timelock", "deadline", "UTXO", "contract"
    ]
    
    found = []
    content_lower = content.lower()
    
    for concept in CONCEPTS:
        if concept.lower() in content_lower and concept not in found:
            found.append(concept)
    
    return found[:10]


# ============ Tutor Endpoints ============

@router.post("/tutor/ask", response_model=TutorResponse)
async def tutor_ask(request: TutorRequest):
    """
    Ask the Tutor agent a question or get help with an error.
    
    Uses the shared ErgoScript knowledge base (RAG) for intelligent responses.
    """
    if not rag_service.is_ready:
        return _fallback_tutor_response(request)
    
    rag_response = rag_service.generate_tutor_response(
        query=request.query,
        error_code=request.error_code,
        error_message=request.error_message,
        script=request.script,
        context=request.context
    )
    
    explanation, suggestions, concepts = _parse_tutor_response(rag_response.content)
    
    return TutorResponse(
        explanation=explanation,
        suggestions=suggestions,
        related_concepts=concepts,
        sources=rag_response.sources[:5],
        confidence=rag_response.confidence
    )


@router.post("/tutor/explain-code", response_model=ExplainResponse)
async def tutor_explain_code(request: ExplainRequest):
    """Ask the Tutor to explain ErgoScript code."""
    if not rag_service.is_ready:
        return ExplainResponse(
            explanation="RAG service not available.",
            concepts=["ErgoScript"],
            sources=[]
        )
    
    rag_response = rag_service.explain_code(request.code)
    concepts = _extract_concepts(rag_response.content)
    
    return ExplainResponse(
        explanation=rag_response.content,
        concepts=concepts,
        sources=rag_response.sources[:5]
    )


# ============ Builder Endpoints ============

@router.post("/builder/generate", response_model=BuilderResponse)
async def builder_generate(request: BuilderRequest):
    """
    Ask the Builder agent to generate ErgoScript code.
    
    Uses the shared knowledge base (RAG) for accurate code generation.
    Constrained to generate only simple, block-compatible code.
    Falls back to templates if API is unavailable.
    """
    # First, try to match a simple template
    template = _get_simple_template(request.query)
    
    if not rag_service.is_ready:
        # Use template if available, otherwise return error
        if template:
            print("\n" + "="*50)
            print("🔧 BUILDER RESPONSE: FALLBACK TEMPLATE")
            print(f"   Reason: RAG service not ready")
            print(f"   Template: {template['code'][:60]}...")
            print("="*50 + "\n")
            return BuilderResponse(
                code=template["code"],
                explanation=template["explanation"],
                warnings=["Using simple template (RAG unavailable)"],
                sources=["template"],
                confidence=0.9
            )
        print("\n" + "="*50)
        print("🔧 BUILDER RESPONSE: DEFAULT FALLBACK")
        print(f"   Reason: RAG not ready, no matching template")
        print("="*50 + "\n")
        return BuilderResponse(
            code='sigmaProp(PK("YOUR_PUBLIC_KEY"))',
            explanation="Basic single signature contract. RAG service not available for custom code.",
            warnings=["RAG service unavailable - using basic template"],
            sources=[],
            confidence=0.5
        )
    
    print("\n" + "="*50)
    print("🤖 BUILDER: Calling Mistral LLM...")
    print(f"   Query: {request.query[:80]}...")
    print("="*50)
    
    rag_response = rag_service.generate_builder_response(
        query=request.query,
        blocks=request.blocks,
        target_format=request.target_format,
        difficulty=request.difficulty
    )
    
    # Check for API errors and fall back to template
    if rag_service.is_api_error(rag_response.content):
        if template:
            print("\n" + "="*50)
            print("🔧 BUILDER RESPONSE: FALLBACK TEMPLATE (API Error)")
            print(f"   Error: {rag_response.content}")
            print(f"   Template: {template['code'][:60]}...")
            print("="*50 + "\n")
            return BuilderResponse(
                code=template["code"],
                explanation=template["explanation"],
                warnings=[rag_response.content.replace("[API_ERROR] ", ""), "Using fallback template"],
                sources=["template"],
                confidence=0.8
            )
        print("\n" + "="*50)
        print("🔧 BUILDER RESPONSE: DEFAULT FALLBACK (API Error)")
        print(f"   Error: {rag_response.content}")
        print("="*50 + "\n")
        return BuilderResponse(
            code='sigmaProp(PK("YOUR_PUBLIC_KEY"))',
            explanation="Basic single signature contract (API temporarily unavailable).",
            warnings=[rag_response.content.replace("[API_ERROR] ", "")],
            sources=[],
            confidence=0.5
        )
    
    code, explanation, warnings = _parse_builder_response(rag_response.content)
    
    # If code has too many warnings (unsupported constructs), fall back to template
    unsupported_count = sum(1 for w in warnings if "not supported" in w.lower())
    if unsupported_count >= 2 and template:
        print("\n" + "="*50)
        print("🔧 BUILDER RESPONSE: FALLBACK TEMPLATE (Complex code)")
        print(f"   Reason: LLM code had {unsupported_count} unsupported constructs")
        print(f"   Template: {template['code'][:60]}...")
        print("="*50 + "\n")
        warnings.append("Complex code simplified to block-compatible template")
        return BuilderResponse(
            code=template["code"],
            explanation=template["explanation"] + f"\n\n(Original code had unsupported constructs: {explanation[:200]}...)",
            warnings=warnings,
            sources=rag_response.sources[:5],
            confidence=0.7
        )
    
    print("\n" + "="*50)
    print("✅ BUILDER RESPONSE: FROM LLM (Mistral)")
    print(f"   Code: {code[:80]}..." if len(code) > 80 else f"   Code: {code}")
    print(f"   Confidence: {rag_response.confidence:.2f}")
    print("="*50 + "\n")
    
    return BuilderResponse(
        code=code,
        explanation=explanation,
        warnings=warnings,
        sources=rag_response.sources[:5],
        confidence=rag_response.confidence
    )


# ============ Shared Endpoints ============

@router.post("/search", response_model=SearchResponse)
async def search_knowledge_base(request: SearchRequest):
    """
    Search the shared ErgoScript knowledge base.
    
    Both Tutor and Builder agents use this same knowledge base.
    """
    results = rag_service.search(request.query, k=request.k)
    
    return SearchResponse(
        results=results,
        count=len(results)
    )


@router.post("/question", response_model=QuestionResponse)
async def answer_question(request: QuestionRequest):
    """Answer a general question about ErgoScript."""
    if not rag_service.is_ready:
        return QuestionResponse(
            answer="RAG service is not available.",
            sources=[],
            confidence=0.0
        )
    
    rag_response = rag_service.answer_question(request.question)
    
    return QuestionResponse(
        answer=rag_response.content,
        sources=rag_response.sources[:5],
        confidence=rag_response.confidence
    )


@router.get("/status")
async def agents_status():
    """Check agent services status."""
    rag_status = rag_service.get_status()
    
    return {
        "tutor": "active" if rag_status["is_ready"] else "fallback",
        "builder": "active" if rag_status["is_ready"] else "fallback",
        "mode": "rag" if rag_status["is_ready"] else "rule-based",
        "rag_service": rag_status
    }

