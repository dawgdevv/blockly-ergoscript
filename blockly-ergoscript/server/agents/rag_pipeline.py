"""
RAG Pipeline for ErgoScript Code Generation

Uses FAISS vector database and Mistral AI to generate ErgoScript code
from natural language queries or visual block representations.
"""

import os
import sys
import json
from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass
from dotenv import load_dotenv
from pathlib import Path

# Add the parent directories to path to import vector_db
current_dir = Path(__file__).parent
server_dir = current_dir.parent
data_dir = server_dir / "data" / "processed"
sys.path.insert(0, str(data_dir))

try:
    from mistralai import Mistral
except ImportError:
    print("⚠️  Mistral AI package not found. Install with:")
    print("pip install mistralai")
    raise

try:
    from vector_db import ErgoScriptVectorDB, SearchResult
except ImportError as e:
    print(f"❌ Error importing vector_db: {e}")
    print(f"   Looking for vector_db.py in: {data_dir}")
    print(f"   Make sure vector_db.py exists in: server/data/processed/")
    raise


@dataclass
class GenerationResult:
    """Result from code generation"""
    code: str
    explanation: str
    sources: List[str]
    confidence: float
    retrieved_docs: List[SearchResult]


class ErgoScriptRAG:
    """
    RAG pipeline for ErgoScript code generation
    
    Features:
    - Natural language to ErgoScript conversion
    - Visual blocks to ErgoScript conversion
    - Context-aware code generation
    - Example-based learning
    """
    
    def __init__(self, 
                 vector_db: ErgoScriptVectorDB,
                 mistral_api_key: str,
                 model: str = "mistral-large-latest"):
        """
        Initialize RAG pipeline
        
        Args:
            vector_db: Initialized ErgoScriptVectorDB instance
            mistral_api_key: Mistral API key
            model: Mistral model to use
        """
        self.vector_db = vector_db
        self.mistral_api_key = mistral_api_key
        self.model = model
        
        # Initialize Mistral client
        self.client = Mistral(api_key=mistral_api_key)
        
        print(f"✅ RAG Pipeline initialized with {model}")
    
    def generate_ergoscript(self, 
                           user_query: str,
                           visual_blocks_json: Optional[Dict] = None,
                           include_examples: bool = True,
                           k_results: int = 5) -> GenerationResult:
        """
        Generate ErgoScript from natural language query or visual blocks
        
        Args:
            user_query: Natural language description
            visual_blocks_json: Optional visual blocks representation
            include_examples: Whether to prioritize code examples
            k_results: Number of context documents to retrieve
            
        Returns:
            GenerationResult with code and metadata
        """
        print(f"\n{'='*70}")
        print("ERGOSCRIPT CODE GENERATION")
        print(f"{'='*70}\n")
        
        # Convert visual blocks to query if provided
        if visual_blocks_json:
            print("📦 Converting visual blocks to query...")
            user_query = self._blocks_to_query(visual_blocks_json)
            print(f"   Generated query: {user_query}\n")
        
        # Retrieve relevant context
        print(f"🔍 Retrieving relevant documentation (k={k_results})...")
        relevant_docs = self._retrieve_context(user_query, k_results, include_examples)
        
        print(f"   Found {len(relevant_docs)} relevant documents")
        for i, doc in enumerate(relevant_docs[:3], 1):
            print(f"   {i}. {doc.source} (score: {doc.score:.4f})")
        
        # Build context
        print(f"\n📝 Building context from retrieved documents...")
        context = self._build_context(relevant_docs)
        
        # Generate response
        print(f"🤖 Generating ErgoScript code with {self.model}...")
        response = self._generate_response(context, user_query)
        
        # Parse response
        result = self._parse_response(response, relevant_docs)
        
        print(f"\n✅ Code generation complete!")
        print(f"   Sources used: {len(result.sources)}")
        print(f"   Confidence: {result.confidence:.2f}")
        
        return result
    
    def generate_with_difficulty(self, 
                                query: str, 
                                difficulty: str = "beginner") -> GenerationResult:
        """
        Generate code examples filtered by difficulty level
        
        Args:
            query: Natural language query
            difficulty: 'beginner', 'intermediate', or 'expert'
            
        Returns:
            GenerationResult
        """
        print(f"\n🎯 Generating {difficulty} level ErgoScript...")
        
        # Search for examples with specific difficulty
        try:
            example_docs = self.vector_db.search_examples(query, difficulty=difficulty, k=3)
        except AttributeError:
            print("   ⚠️  search_examples not available, using basic search")
            example_docs = []
        
        # Get general documentation
        general_docs = self.vector_db.search(query, k=2)
        
        # Combine
        all_docs = example_docs + general_docs
        
        if not all_docs:
            print("⚠️  No relevant examples found, using general search...")
            all_docs = self.vector_db.search(query, k=5)
        
        context = self._build_context(all_docs)
        
        enhanced_query = f"{query}\n\nPlease provide a {difficulty}-level ErgoScript example with clear explanations."
        
        response = self._generate_response(context, enhanced_query)
        return self._parse_response(response, all_docs)
    
    def generate_from_template(self, 
                              template_type: str,
                              parameters: Dict) -> GenerationResult:
        """
        Generate code from common templates
        
        Args:
            template_type: Type of template ('lock', 'token_sale', 'multisig', etc.)
            parameters: Template parameters
            
        Returns:
            GenerationResult
        """
        # Build query from template
        query = self._build_template_query(template_type, parameters)
        
        print(f"\n📋 Generating from template: {template_type}")
        print(f"   Parameters: {parameters}")
        
        # Search for relevant examples of this type
        try:
            category_docs = self.vector_db.search_by_category(query, template_type, k=3)
        except AttributeError:
            print("   ⚠️  search_by_category not available, using basic search")
            category_docs = []
            
        general_docs = self.vector_db.search(query, k=2)
        
        all_docs = category_docs + general_docs
        context = self._build_context(all_docs)
        
        response = self._generate_response(context, query)
        return self._parse_response(response, all_docs)
    
    def explain_code(self, ergoscript_code: str) -> str:
        """
        Explain existing ErgoScript code
        
        Args:
            ergoscript_code: ErgoScript code to explain
            
        Returns:
            Detailed explanation
        """
        print(f"\n🔍 Analyzing ErgoScript code...")
        
        # Search for similar code patterns
        similar_docs = self.vector_db.search(ergoscript_code, k=5)
        context = self._build_context(similar_docs)
        
        prompt = f"""Based on the following ErgoScript documentation and examples:

{context}

Please provide a detailed explanation of this ErgoScript code:

```scala
{ergoscript_code}
```

Explain:
1. What the code does
2. Key ErgoScript concepts used
3. How each part works
4. Potential use cases
"""
        
        response = self._generate_response_direct(prompt)
        return response
    
    def interactive_generation(self):
        """Interactive code generation session"""
        print(f"\n{'='*70}")
        print("ERGOSCRIPT INTERACTIVE CODE GENERATOR")
        print(f"{'='*70}\n")
        print("Commands:")
        print("  - Type your request to generate ErgoScript")
        print("  - 'examples' - Show available example types")
        print("  - 'explain <code>' - Explain ErgoScript code")
        print("  - 'exit' - Quit")
        print()
        
        while True:
            try:
                user_input = input("💬 You: ").strip()
                
                if not user_input:
                    continue
                
                if user_input.lower() == 'exit':
                    print("👋 Goodbye!")
                    break
                
                if user_input.lower() == 'examples':
                    self._show_examples()
                    continue
                
                if user_input.lower().startswith('explain'):
                    code = user_input[7:].strip()
                    explanation = self.explain_code(code)
                    print(f"\n🤖 Explanation:\n{explanation}\n")
                    continue
                
                # Generate code
                result = self.generate_ergoscript(user_input)
                
                print(f"\n{'='*70}")
                print("GENERATED ERGOSCRIPT")
                print(f"{'='*70}\n")
                print(result.code)
                print(f"\n{'='*70}")
                print("EXPLANATION")
                print(f"{'='*70}\n")
                print(result.explanation)
                print(f"\n📚 Sources: {', '.join(result.sources[:3])}")
                print(f"💯 Confidence: {result.confidence:.2f}\n")
                
            except KeyboardInterrupt:
                print("\n👋 Goodbye!")
                break
            except Exception as e:
                import traceback
                print(f"\n❌ Error: {type(e).__name__}: {str(e)}")
                print("\nFull traceback:")
                traceback.print_exc()
                print()
    
    # Private methods
    
    def _retrieve_context(self, 
                         query: str, 
                         k: int,
                         include_examples: bool) -> List[SearchResult]:
        """Retrieve relevant context with smart filtering"""
        try:
            if include_examples:
                # Try to get mix of examples and documentation
                all_docs = []
                
                # Try advanced search methods if they exist
                try:
                    examples = self.vector_db.search_by_type(query, 'example', k=max(2, k//3))
                    all_docs.extend(examples)
                except AttributeError:
                    print("   ⚠️  search_by_type not available, using basic search")
                
                try:
                    code_chunks = self.vector_db.search_code_only(query, k=max(1, k//4))
                    all_docs.extend(code_chunks)
                except AttributeError:
                    print("   ⚠️  search_code_only not available")
                
                # Always do general search
                general = self.vector_db.search(query, k=max(2, k//3))
                all_docs.extend(general)
                
                # Deduplicate
                seen = set()
                unique_docs = []
                
                for doc in all_docs:
                    doc_id = (doc.source, doc.index)
                    if doc_id not in seen:
                        seen.add(doc_id)
                        unique_docs.append(doc)
                        if len(unique_docs) >= k:
                            break
                
                return unique_docs[:k]
            else:
                return self.vector_db.search(query, k=k)
        except Exception as e:
            print(f"   ⚠️  Error in _retrieve_context: {str(e)}")
            print(f"   Falling back to basic search...")
            return self.vector_db.search(query, k=k)
    
    def _build_context(self, docs: List[SearchResult]) -> str:
        """Build formatted context from retrieved documents"""
        context_parts = []
        
        for i, doc in enumerate(docs, 1):
            context_part = f"--- Document {i} ---\n"
            context_part += f"Source: {doc.source}\n"
            context_part += f"Type: {doc.doc_type} ({doc.chunk_type})\n"
            context_part += f"Category: {doc.category}\n"
            context_part += f"Relevance Score: {doc.score:.4f}\n\n"
            context_part += doc.content
            context_part += "\n"
            
            context_parts.append(context_part)
        
        return "\n".join(context_parts)
    
    def _generate_response(self, context: str, question: str) -> str:
        """Generate response using Mistral with structured prompt"""
        
        system_prompt = """You are an expert ErgoScript developer assistant with deep knowledge of:
- ErgoScript language syntax and semantics
- UTXO model and blockchain concepts
- Sigma protocols and cryptographic primitives
- Smart contract design patterns
- Security best practices

Your role is to help users write correct, secure, and efficient ErgoScript code."""

        user_prompt = f"""Based on the following ErgoScript documentation and examples:

{context}

User Request: {question}

Please provide:
1. **ErgoScript Code**: Complete, working ErgoScript code that fulfills the request
2. **Explanation**: Clear explanation of how the code works
3. **Key Concepts**: Important ErgoScript concepts used
4. **Usage Notes**: How to use this code and any important considerations

Format your response with clear sections."""

        try:
            response = self.client.chat.complete(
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
            print(f"\n⚠️  Error calling Mistral API: {type(e).__name__}: {str(e)}")
            raise
    
    def _generate_response_direct(self, prompt: str) -> str:
        """Generate response with direct prompt"""
        try:
            response = self.client.chat.complete(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
                max_tokens=2000
            )
            
            return response.choices[0].message.content
        except Exception as e:
            print(f"\n⚠️  Error calling Mistral API: {type(e).__name__}: {str(e)}")
            raise
    
    def _parse_response(self, 
                       response: str, 
                       docs: List[SearchResult]) -> GenerationResult:
        """Parse response into structured result"""
        
        # Extract code blocks
        code_blocks = []
        lines = response.split('\n')
        in_code_block = False
        current_block = []
        
        for line in lines:
            if line.strip().startswith('```'):
                if in_code_block:
                    code_blocks.append('\n'.join(current_block))
                    current_block = []
                in_code_block = not in_code_block
            elif in_code_block:
                current_block.append(line)
        
        # Get main code block (usually the first one)
        code = code_blocks[0] if code_blocks else ""
        
        # Rest is explanation
        explanation = response
        
        # Extract sources
        sources = list(set(doc.source for doc in docs))
        
        # Calculate confidence based on retrieval scores
        if docs:
            avg_score = sum(doc.score for doc in docs) / len(docs)
            confidence = min(avg_score / 2.0, 1.0)
        else:
            confidence = 0.5
        
        return GenerationResult(
            code=code,
            explanation=explanation,
            sources=sources,
            confidence=confidence,
            retrieved_docs=docs
        )
    
    def _blocks_to_query(self, blocks: Dict) -> str:
        """Convert visual blocks JSON to natural language query"""
        query_parts = []
        
        for block in blocks.get('blocks', []):
            block_type = block.get('type')
            
            if block_type == 'check_value':
                comp = block.get('comparison', '>=')
                val = block.get('value', 0)
                query_parts.append(f"check if box value is {comp} {val}")
                
            elif block_type == 'verify_signature':
                query_parts.append("verify signature from public key")
                
            elif block_type == 'check_height':
                comp = block.get('comparison', '>=')
                height = block.get('height', 0)
                query_parts.append(f"check if HEIGHT is {comp} {height}")
                
            elif block_type == 'iterate_outputs':
                condition = block.get('condition', '')
                query_parts.append(f"iterate over OUTPUTS and check {condition}")
                
            elif block_type == 'check_token':
                token_id = block.get('token_id', '')
                query_parts.append(f"verify token {token_id}")
                
            elif block_type == 'multisig':
                threshold = block.get('threshold', 2)
                query_parts.append(f"require {threshold} signatures (multisig)")
        
        if query_parts:
            query = "Generate ErgoScript that: " + ", and ".join(query_parts)
        else:
            query = "Generate ErgoScript based on the provided block structure"
        
        return query
    
    def _build_template_query(self, template_type: str, parameters: Dict) -> str:
        """Build query from template type and parameters"""
        
        templates = {
            'lock': "Create a time-locked contract that can be spent after height {height}",
            'token_sale': "Create a token sale contract for {amount} tokens at {price} ERG each",
            'multisig': "Create a multisig contract requiring {threshold} of {total} signatures",
            'escrow': "Create an escrow contract with buyer, seller, and arbiter",
            'swap': "Create an atomic swap contract for trading tokens"
        }
        
        template = templates.get(template_type, "Create a {template_type} contract")
        query = template.format(template_type=template_type, **parameters)
        
        return query
    
    def _show_examples(self):
        """Show available example types"""
        try:
            stats = self.vector_db.get_statistics()
            
            print(f"\n{'='*70}")
            print("AVAILABLE EXAMPLES")
            print(f"{'='*70}\n")
            
            print(f"📊 Total Documents: {stats['total_documents']}")
            print(f"\n📁 By Type:")
            for doc_type, count in stats['by_type'].items():
                print(f"   {doc_type}: {count}")
            
            print(f"\n🏷️  Categories:")
            for category, count in sorted(stats['by_category'].items(), key=lambda x: x[1], reverse=True)[:10]:
                if category and category != 'general':
                    print(f"   {category}: {count}")
            print()
        except Exception as e:
            print(f"\n⚠️  Error getting statistics: {type(e).__name__}: {str(e)}")
            print("   Vector database may not have get_statistics method")


def main():
    """Demo usage of RAG pipeline"""
    import sys
    
    # Load environment variables from .env file
    load_dotenv()
    
    print("="*70)
    print("ERGOSCRIPT RAG PIPELINE")
    print("="*70)
    
    # Get API key from environment
    mistral_api_key = os.getenv('MISTRAL_API_KEY')
    if not mistral_api_key:
        print("\n❌ MISTRAL_API_KEY not found in environment variables")
        print("   Create a .env file with:")
        print("   MISTRAL_API_KEY=your_api_key_here")
        print("\n   Or set it with: export MISTRAL_API_KEY='your-api-key'")
        return
    
    print(f"✅ Loaded API key from environment")
    
    # Load vector database - FIX THE PATH
    faiss_db_path = data_dir.parent.parent / "data" / "processed" / "faiss_db"
    print(f"\n📂 Loading vector database from: {faiss_db_path}")
    
    vector_db = ErgoScriptVectorDB(persist_directory=str(faiss_db_path))
    
    try:
        vector_db.load()
    except FileNotFoundError:
        print(f"❌ Vector database not found at: {faiss_db_path}")
        print("   Create one first with:")
        print(f"   cd {data_dir}")
        print("   python vector_db.py . create lightweight")
        return
    
    # Initialize RAG pipeline
    rag = ErgoScriptRAG(
        vector_db=vector_db,
        mistral_api_key=mistral_api_key,
        model="mistral-large-latest"
    )
    
    # Check for command line query
    if len(sys.argv) > 1:
        query = " ".join(sys.argv[1:])
        print(f"\n🔍 Query: {query}\n")
        
        result = rag.generate_ergoscript(query)
        
        print(f"\n{'='*70}")
        print("GENERATED ERGOSCRIPT")
        print(f"{'='*70}\n")
        print(result.code)
        print(f"\n{'='*70}")
        print("EXPLANATION")
        print(f"{'='*70}\n")
        print(result.explanation)
        print(f"\n📚 Sources: {', '.join(result.sources[:5])}")
        print(f"💯 Confidence: {result.confidence:.2f}\n")
    else:
        # Interactive mode
        rag.interactive_generation()


if __name__ == '__main__':
    main()