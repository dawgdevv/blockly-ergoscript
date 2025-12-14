"""
Unified RAG Service for Tutor and Builder Agents.

Provides a shared knowledge base using the ErgoScript vector database
and Mistral AI for intelligent responses.
"""
import os
import sys
from pathlib import Path
from typing import Optional, List, Dict, Any
from dataclasses import dataclass
from enum import Enum
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add paths for imports
server_dir = Path(__file__).parent.parent.parent
data_processed_dir = server_dir / "data" / "processed"
agents_dir = server_dir / "agents"
sys.path.insert(0, str(data_processed_dir))
sys.path.insert(0, str(agents_dir))

# Import Mistral
try:
    from mistralai import Mistral
    MISTRAL_AVAILABLE = True
except ImportError:
    print("⚠️  Mistral AI package not found. Install with: pip install mistralai")
    Mistral = None
    MISTRAL_AVAILABLE = False

# Import Vector DB
try:
    from vector_db import ErgoScriptVectorDB, SearchResult
    VECTOR_DB_AVAILABLE = True
except ImportError as e:
    print(f"⚠️  Could not import vector_db: {e}")
    print(f"   Looking for vector_db.py in: {data_processed_dir}")
    ErgoScriptVectorDB = None
    SearchResult = None
    VECTOR_DB_AVAILABLE = False


class AgentRole(Enum):
    """Role of the agent using RAG"""
    TUTOR = "tutor"
    BUILDER = "builder"


@dataclass
class RAGResponse:
    """Response from RAG service"""
    content: str
    sources: List[str]
    confidence: float
    retrieved_docs: List[Dict[str, Any]]


class UnifiedRAGService:
    """
    Unified RAG service for both Tutor and Builder agents.
    
    Features:
    - Shared knowledge base (ErgoScript docs, examples, specs)
    - Role-specific prompts and responses
    - Context-aware generation
    - Singleton pattern for efficiency
    """
    
    _instance: Optional['UnifiedRAGService'] = None
    _initialized: bool = False
    
    def __new__(cls):
        """Singleton pattern for shared service"""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        """Initialize the RAG service (only once)"""
        if self._initialized:
            return
        
        self.vector_db = None
        self.mistral_client = None
        self.model = "mistral-large-latest"
        self.is_ready = False
        
        self._load_services()
        self._initialized = True
    
    def _load_services(self):
        """Load vector database and Mistral client"""
        print("\n" + "="*60)
        print("INITIALIZING RAG SERVICE")
        print("="*60)
        
        # Load Mistral API key
        mistral_api_key = os.getenv('MISTRAL_API_KEY')
        
        if not mistral_api_key:
            print("⚠️  MISTRAL_API_KEY not found in environment")
        elif not MISTRAL_AVAILABLE:
            print("⚠️  Mistral package not installed")
        else:
            try:
                self.mistral_client = Mistral(api_key=mistral_api_key)
                print("✅ Mistral client initialized")
            except Exception as e:
                print(f"⚠️  Failed to initialize Mistral: {e}")
        
        # Load vector database
        if not VECTOR_DB_AVAILABLE:
            print("⚠️  Vector database module not available")
        else:
            faiss_db_path = data_processed_dir / "faiss_db"
            print(f"📂 Loading vector database from: {faiss_db_path}")
            
            try:
                self.vector_db = ErgoScriptVectorDB(
                    persist_directory=str(faiss_db_path),
                    model_name="best_overall"
                )
                self.vector_db.load()
                print("✅ Vector database loaded")
            except FileNotFoundError:
                print(f"⚠️  Vector database not found at: {faiss_db_path}")
            except Exception as e:
                print(f"⚠️  Failed to load vector database: {e}")
        
        # Set ready status
        self.is_ready = self.mistral_client is not None and self.vector_db is not None
        
        if self.is_ready:
            print("✅ RAG Service is READY")
        else:
            print("⚠️  RAG Service in FALLBACK mode (rule-based responses)")
        print("="*60 + "\n")
    
    def search(self, query: str, k: int = 5) -> List[Dict[str, Any]]:
        """
        Search the knowledge base.
        
        Args:
            query: Search query
            k: Number of results to return
            
        Returns:
            List of search results with metadata
        """
        if not self.is_ready or self.vector_db is None:
            return []
        
        try:
            results = self.vector_db.search(query, k=k)
            return [
                {
                    "content": r.content,
                    "source": r.source,
                    "doc_type": r.doc_type,
                    "category": r.category,
                    "score": r.score,
                }
                for r in results
            ]
        except Exception as e:
            print(f"⚠️  Search error: {e}")
            return []
    
    def generate_tutor_response(
        self,
        query: str,
        error_code: Optional[str] = None,
        error_message: Optional[str] = None,
        script: Optional[str] = None,
        context: Optional[str] = None,
    ) -> RAGResponse:
        """
        Generate a response from the Tutor agent.
        
        The Tutor explains concepts, errors, and helps users understand ErgoScript.
        """
        if not self.is_ready:
            return RAGResponse(
                content="RAG service is not available. Please check your configuration.",
                sources=[],
                confidence=0.0,
                retrieved_docs=[]
            )
        
        # Build search query
        search_query = query
        if error_code:
            search_query += f" error {error_code}"
        if error_message:
            search_query += f" {error_message}"
        
        # Retrieve relevant docs
        retrieved = self.search(search_query, k=5)
        
        # Build context from retrieved docs
        doc_context = self._build_context(retrieved)
        
        # Build prompt for Tutor
        system_prompt = """You are an expert ErgoScript Tutor. Your role is to:
- Explain ErgoScript concepts in simple, understandable terms
- Help users understand errors and how to fix them
- Provide clear examples and analogies
- Guide users through best practices
- Be patient and encouraging

Always be helpful and educational. Use simple language for beginners but provide technical depth when needed."""

        user_prompt = f"""Based on this ErgoScript documentation:

{doc_context}

User's Question: {query}
"""
        
        if error_code or error_message:
            user_prompt += f"""
Error Information:
- Code: {error_code or 'N/A'}
- Message: {error_message or 'N/A'}

Please explain what this error means and how to fix it.
"""
        
        if script:
            user_prompt += f"""
ErgoScript Code:
```scala
{script}
```

Please analyze this code and provide helpful feedback.
"""
        
        if context:
            user_prompt += f"""
Additional Context: {context}
"""
        
        user_prompt += """
Please provide:
1. A clear explanation
2. Specific suggestions or fixes
3. Related concepts to learn

Be educational and supportive."""

        # Generate response
        response = self._generate_response(system_prompt, user_prompt)
        
        return RAGResponse(
            content=response,
            sources=[d["source"] for d in retrieved],
            confidence=self._calculate_confidence(retrieved),
            retrieved_docs=retrieved
        )
    
    def generate_builder_response(
        self,
        query: str,
        blocks: Optional[List[Dict]] = None,
        target_format: str = "ergoscript",
        difficulty: str = "intermediate",
    ) -> RAGResponse:
        """
        Generate a response from the Builder agent.
        
        The Builder generates ErgoScript code and helps construct smart contracts.
        """
        if not self.is_ready:
            return RAGResponse(
                content="RAG service is not available. Please check configuration.",
                sources=[],
                confidence=0.0,
                retrieved_docs=[]
            )
        
        # Build search query
        search_query = f"ErgoScript {query}"
        if blocks:
            block_types = [b.get("type", "") for b in blocks]
            search_query += " " + " ".join(block_types)
        
        # Retrieve relevant docs
        retrieved = self.search(search_query, k=6)
        
        # Build context from retrieved docs
        doc_context = self._build_context(retrieved)
        
        # Build prompt for Builder - CONSTRAINED to simple block-compatible patterns
        system_prompt = """You are an ErgoScript Builder that generates SIMPLE code compatible with visual Blockly blocks.

CRITICAL: You must ONLY use these supported constructs that can be rendered as visual blocks:

SUPPORTED BLOCK TYPES:
1. Public Keys: PK("address") - single signature requirement
2. Logic: && (AND), || (OR) - combine conditions  
3. Comparison: ==, !=, >, >=, <, <= - compare values
4. Timelock: if (HEIGHT <= N) { expr1 } else { expr2 }
5. Threshold: atLeast(N, Coll(PK("a"), PK("b"), PK("c")))
6. Box Access: SELF, SELF.value, SELF.creationInfo._1
7. Numbers: 1000L (Long constants)
8. HEIGHT: blockchain height
9. sigmaProp() wrapper (transparent - just use inner condition)

SIMPLE PATTERNS ONLY - Examples:
- Single signature: sigmaProp(PK("pk1"))
- Multi-sig 2-of-3: sigmaProp(atLeast(2, Coll(PK("pk1"), PK("pk2"), PK("pk3"))))
- AND condition: sigmaProp(PK("pk1") && PK("pk2"))
- OR condition: sigmaProp(PK("pk1") || PK("pk2"))
- Timelock: sigmaProp(if (HEIGHT <= 1000L) { PK("pk1") } else { PK("pk2") })
- Value check: sigmaProp(SELF.value >= 1000000L && PK("pk1"))

DO NOT USE (not supported by blocks):
- val declarations with complex expressions
- INPUTS, OUTPUTS collections
- .exists(), .forall(), .filter(), .map(), .fold()
- Registers (R4-R9)
- Tokens
- Complex nested conditions (max 2-3 levels)
- Custom functions or def statements
- getVar, CONTEXT
- blake2b256, sha256 hashes
- Collection operations

Keep code FLAT and SIMPLE. Maximum 3 levels of nesting.
Always wrap the final condition in sigmaProp()."""

        user_prompt = f"""Generate SIMPLE ErgoScript code for visual blocks.

Reference documentation:
{doc_context}

User's Request: {query}
"""
        
        if blocks:
            user_prompt += f"""
Existing Visual Blocks:
```json
{blocks}
```

Generate simple code matching these blocks.
"""
        
        user_prompt += """
REQUIREMENTS:
1. Use ONLY supported block constructs (PK, &&, ||, atLeast, HEIGHT, SELF.value, comparisons)
2. Keep it SIMPLE - no complex collection operations
3. Maximum 3 nesting levels
4. Always wrap in sigmaProp()
5. Brief explanation of what the code does

Output format:
```scala
// Your simple ErgoScript here
sigmaProp(...)
```

Explanation: [1-2 sentences about what it does]"""

        # Generate response
        response = self._generate_response(system_prompt, user_prompt)
        
        return RAGResponse(
            content=response,
            sources=[d["source"] for d in retrieved],
            confidence=self._calculate_confidence(retrieved),
            retrieved_docs=retrieved
        )
    
    def explain_code(self, ergoscript_code: str) -> RAGResponse:
        """
        Explain existing ErgoScript code.
        """
        if not self.is_ready:
            return RAGResponse(
                content="RAG service is not available.",
                sources=[],
                confidence=0.0,
                retrieved_docs=[]
            )
        
        # Search for similar patterns
        retrieved = self.search(ergoscript_code, k=5)
        doc_context = self._build_context(retrieved)
        
        system_prompt = """You are an expert ErgoScript analyst. Explain code clearly and thoroughly."""
        
        user_prompt = f"""Based on this ErgoScript documentation:

{doc_context}

Please explain this ErgoScript code:

```scala
{ergoscript_code}
```

Provide:
1. What the code does (high-level overview)
2. Line-by-line explanation of key parts
3. ErgoScript concepts used
4. Potential use cases
5. Any improvements or security considerations"""

        response = self._generate_response(system_prompt, user_prompt)
        
        return RAGResponse(
            content=response,
            sources=[d["source"] for d in retrieved],
            confidence=self._calculate_confidence(retrieved),
            retrieved_docs=retrieved
        )
    
    def answer_question(self, question: str) -> RAGResponse:
        """
        Answer a general question about ErgoScript.
        """
        if not self.is_ready:
            return RAGResponse(
                content="RAG service is not available.",
                sources=[],
                confidence=0.0,
                retrieved_docs=[]
            )
        
        retrieved = self.search(question, k=5)
        doc_context = self._build_context(retrieved)
        
        system_prompt = """You are an ErgoScript expert assistant. Answer questions accurately and helpfully."""
        
        user_prompt = f"""Based on this ErgoScript documentation:

{doc_context}

Question: {question}

Provide a clear, accurate, and helpful answer. Include code examples where appropriate."""

        response = self._generate_response(system_prompt, user_prompt)
        
        return RAGResponse(
            content=response,
            sources=[d["source"] for d in retrieved],
            confidence=self._calculate_confidence(retrieved),
            retrieved_docs=retrieved
        )
    
    def _build_context(self, docs: List[Dict[str, Any]]) -> str:
        """Build context string from retrieved documents"""
        if not docs:
            return "No relevant documentation found."
        
        parts = []
        for i, doc in enumerate(docs, 1):
            part = f"--- Document {i} ---\n"
            part += f"Source: {doc.get('source', 'Unknown')}\n"
            part += f"Type: {doc.get('doc_type', 'Unknown')} | Category: {doc.get('category', 'General')}\n"
            part += f"Relevance: {doc.get('score', 0):.3f}\n\n"
            part += doc.get('content', '')
            parts.append(part)
        
        return "\n\n".join(parts)
    
    def _generate_response(self, system_prompt: str, user_prompt: str) -> str:
        """Generate response using Mistral with robust error handling"""
        if self.mistral_client is None:
            return "[API_ERROR] Mistral client is not available."
        
        try:
            response = self.mistral_client.chat.complete(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.1,
                max_tokens=2000
            )
            return response.choices[0].message.content
        except Exception as e:
            error_str = str(e)
            # Check for common API errors
            if "520" in error_str or "502" in error_str or "503" in error_str or "504" in error_str:
                return "[API_ERROR] Mistral API server temporarily unavailable. Please try again."
            elif "401" in error_str or "403" in error_str:
                return "[API_ERROR] Mistral API authentication failed. Check your API key."
            elif "429" in error_str:
                return "[API_ERROR] Rate limit exceeded. Please wait and try again."
            elif "timeout" in error_str.lower():
                return "[API_ERROR] Request timed out. Please try again."
            else:
                return f"[API_ERROR] Error generating response: {error_str}"
    
    def is_api_error(self, content: str) -> bool:
        """Check if response content indicates an API error"""
        return content.startswith("[API_ERROR]")
    
    def _calculate_confidence(self, docs: List[Dict[str, Any]]) -> float:
        """Calculate confidence score from retrieved documents"""
        if not docs:
            return 0.0
        
        scores = [d.get("score", 0) for d in docs]
        avg_score = sum(scores) / len(scores)
        return min(avg_score / 2.0, 1.0)
    
    def get_status(self) -> Dict[str, Any]:
        """Get service status"""
        return {
            "is_ready": self.is_ready,
            "has_vector_db": self.vector_db is not None,
            "has_mistral": self.mistral_client is not None,
            "model": self.model,
            "mistral_available": MISTRAL_AVAILABLE,
            "vector_db_available": VECTOR_DB_AVAILABLE
        }


# Global singleton instance
rag_service = UnifiedRAGService()
