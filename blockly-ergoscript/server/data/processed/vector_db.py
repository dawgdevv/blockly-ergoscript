"""
Complete FIXED vector_db.py

Copy this entire file to replace your vector_db.py
Main fix: Proper 2D array handling for FAISS search
"""

import os
import json
import pickle
import numpy as np
from typing import List, Dict, Optional, Tuple
from pathlib import Path
from dataclasses import dataclass, asdict
import time

try:
    import faiss
    from sentence_transformers import SentenceTransformer
except ImportError:
    print("⚠️  Required packages not found. Install with:")
    print("pip install faiss-cpu sentence-transformers")
    print("Or for GPU: pip install faiss-gpu sentence-transformers")
    raise


@dataclass
class SearchResult:
    """Structured search result with metadata"""
    content: str
    source: str
    doc_type: str
    category: str
    chunk_type: str
    score: float
    metadata: Dict
    index: int


class ErgoScriptVectorDB:
    """
    High-quality vector database manager for ErgoScript documentation using FAISS
    
    Features:
    - State-of-the-art embeddings with Sentence Transformers
    - Lightning-fast search with FAISS
    - Persistent storage
    - Metadata filtering
    - GPU acceleration support
    """
    
    # Best models for high-quality embeddings (one-time use)
    BEST_MODELS = {
        'best_overall': 'BAAI/bge-large-en-v1.5',           # Top quality, 1024 dims (HEAVY)
        'best_code': 'sentence-transformers/multi-qa-mpnet-base-dot-v1',  # 768 dims
        'best_technical': 'sentence-transformers/all-mpnet-base-v2',      # 768 dims
        'fastest_quality': 'sentence-transformers/all-MiniLM-L12-v2',     # 384 dims (LIGHT)
        'lightweight': 'sentence-transformers/all-MiniLM-L6-v2'           # 384 dims (VERY LIGHT)
    }
    
    def __init__(self, 
                 persist_directory: str = "./faiss_db",
                 model_name: str = "best_overall",
                 device: str = None):
        """
        Initialize vector database manager with FAISS and Sentence Transformers
        
        Args:
            persist_directory: Directory for persistent storage
            model_name: Model to use ('best_overall', 'best_code', 'best_technical')
            device: Device to run model on (None=auto, 'cpu', 'cuda')
        """
        self.persist_directory = Path(persist_directory)
        self.persist_directory.mkdir(parents=True, exist_ok=True)
        
        # Auto-detect device if not specified
        if device is None:
            try:
                import torch
                device = 'cuda' if torch.cuda.is_available() else 'cpu'
            except:
                device = 'cpu'
        
        # Get model name
        if model_name in self.BEST_MODELS:
            actual_model = self.BEST_MODELS[model_name]
        else:
            actual_model = model_name
        
        print(f"\n{'='*70}")
        print("INITIALIZING VECTOR DATABASE")
        print(f"{'='*70}")
        print(f"\n🤖 Loading embeddings model: {actual_model}")
        print(f"   Device: {device.upper()}")
        
        # Load model
        start_time = time.time()
        self.model = SentenceTransformer(actual_model, device=device)
        self.embedding_dim = self.model.get_sentence_embedding_dimension()
        load_time = time.time() - start_time
        
        print(f"✅ Model loaded in {load_time:.2f}s")
        print(f"   Embedding dimension: {self.embedding_dim}")
        
        # Initialize storage
        self.index = None
        self.documents = []
        self.metadatas = []
    
    def create_vectorstore(self, 
                          chunks: List[Dict], 
                          batch_size: int = 16,
                          use_gpu: bool = False,
                          save_every: int = 1000) -> None:
        """
        Create FAISS index from document chunks (MEMORY OPTIMIZED)
        
        Args:
            chunks: List of document chunks
            batch_size: Batch size for embedding generation (smaller = less memory)
            use_gpu: Whether to use GPU for FAISS index (requires faiss-gpu)
            save_every: Save progress every N documents (for large datasets)
        """
        print(f"\n{'='*70}")
        print("CREATING VECTOR DATABASE (MEMORY OPTIMIZED)")
        print(f"{'='*70}")
        
        print(f"\n📊 Processing {len(chunks)} documents...")
        print(f"   Batch size: {batch_size} (reduced for memory efficiency)")
        print(f"   FAISS index type: {'GPU' if use_gpu else 'CPU'}")
        
        # Extract texts and metadata
        texts = []
        metadatas = []
        
        for chunk in chunks:
            texts.append(chunk['content'])
            
            # Store metadata
            metadata = {
                'source': chunk.get('source', 'unknown'),
                'type': chunk.get('type', chunk.get('doc_type', 'unknown')),
                'category': chunk.get('category', ''),
                'subcategory': chunk.get('subcategory', ''),
                'difficulty': chunk.get('difficulty', ''),
                'chunk_type': chunk.get('chunk_type', ''),
                'section': chunk.get('section', ''),
                'chunk_id': chunk.get('chunk_id', '')
            }
            
            # Add optional fields
            if 'has_code' in chunk:
                metadata['has_code'] = chunk['has_code']
            if 'code_language' in chunk:
                metadata['code_language'] = chunk['code_language']
            if 'related_concepts' in chunk:
                metadata['related_concepts'] = chunk.get('related_concepts', [])
            
            metadatas.append(metadata)
        
        # Initialize FAISS index first (before generating embeddings)
        print(f"\n⏳ Initializing FAISS index...")
        if use_gpu and faiss.get_num_gpus() > 0:
            res = faiss.StandardGpuResources()
            index_cpu = faiss.IndexFlatIP(self.embedding_dim)
            self.index = faiss.index_cpu_to_gpu(res, 0, index_cpu)
        else:
            self.index = faiss.IndexFlatIP(self.embedding_dim)
        
        # Generate embeddings in small batches and add immediately (memory efficient)
        print(f"\n⏳ Generating embeddings in batches (memory efficient mode)...")
        start_time = time.time()
        
        total_batches = (len(texts) + batch_size - 1) // batch_size
        
        for i in range(0, len(texts), batch_size):
            batch_texts = texts[i:i + batch_size]
            
            # Generate embeddings for this batch
            batch_embeddings = self.model.encode(
                batch_texts,
                batch_size=batch_size,
                show_progress_bar=False,
                convert_to_numpy=True,
                normalize_embeddings=True
            ).astype('float32')
            
            # Add to index immediately (don't store in memory)
            self.index.add(batch_embeddings)
            
            # Clear batch from memory
            del batch_embeddings
            
            batch_num = (i // batch_size) + 1
            print(f"   ✓ Batch {batch_num}/{total_batches} complete ({i + len(batch_texts)}/{len(texts)} docs)")
            
            # Periodic save for very large datasets
            if save_every and (i + batch_size) % save_every == 0:
                print(f"   💾 Checkpoint save at {i + batch_size} documents...")
                self.documents = texts[:i + batch_size]
                self.metadatas = metadatas[:i + batch_size]
                self.save(name="ergoscript_index_temp")
        
        embed_time = time.time() - start_time
        
        print(f"\n✅ Embeddings generated and indexed in {embed_time:.2f}s")
        print(f"   Average time: {embed_time/len(texts)*1000:.2f}ms per document")
        print(f"   Total vectors in index: {self.index.ntotal}")
        
        # Store documents and metadata
        self.documents = texts
        self.metadatas = metadatas
        
        # Save to disk
        self.save()
        
        # Print statistics
        self._print_creation_stats(chunks)
        
        # Clean up temporary checkpoint if exists
        temp_files = [
            self.persist_directory / "ergoscript_index_temp.faiss",
            self.persist_directory / "ergoscript_index_temp.pkl"
        ]
        for temp_file in temp_files:
            if temp_file.exists():
                temp_file.unlink()
                print(f"   🗑️  Cleaned up temporary file: {temp_file.name}")
    
    def save(self, name: str = "ergoscript_index") -> None:
        """
        Save FAISS index and metadata to disk
        
        Args:
            name: Base name for saved files
        """
        print(f"\n💾 Saving vector database...")
        
        # Save FAISS index
        index_path = self.persist_directory / f"{name}.faiss"
        
        # Convert GPU index to CPU for saving if needed
        if hasattr(self.index, 'getDevice'):
            cpu_index = faiss.index_gpu_to_cpu(self.index)
            faiss.write_index(cpu_index, str(index_path))
        else:
            faiss.write_index(self.index, str(index_path))
        
        # Save documents and metadata
        data = {
            'documents': self.documents,
            'metadatas': self.metadatas,
            'embedding_dim': self.embedding_dim,
            'model_name': self.model.get_sentence_embedding_dimension()
        }
        
        data_path = self.persist_directory / f"{name}.pkl"
        with open(data_path, 'wb') as f:
            pickle.dump(data, f)
        
        print(f"✅ Saved to {self.persist_directory}/")
        print(f"   - {name}.faiss ({os.path.getsize(index_path) / 1024 / 1024:.2f} MB)")
        print(f"   - {name}.pkl ({os.path.getsize(data_path) / 1024 / 1024:.2f} MB)")
    
    def load(self, name: str = "ergoscript_index", use_gpu: bool = False) -> None:
        """
        Load FAISS index and metadata from disk
        
        Args:
            name: Base name of saved files
            use_gpu: Whether to load index to GPU
        """
        print(f"\n📂 Loading vector database from {self.persist_directory}/...")
        
        index_path = self.persist_directory / f"{name}.faiss"
        data_path = self.persist_directory / f"{name}.pkl"
        
        if not index_path.exists() or not data_path.exists():
            raise FileNotFoundError(
                f"Vector database not found at {self.persist_directory}/. "
                f"Create one first using create_vectorstore()"
            )
        
        # Load FAISS index
        self.index = faiss.read_index(str(index_path))
        
        # Move to GPU if requested
        if use_gpu and faiss.get_num_gpus() > 0:
            res = faiss.StandardGpuResources()
            self.index = faiss.index_cpu_to_gpu(res, 0, self.index)
        
        # Load documents and metadata
        with open(data_path, 'rb') as f:
            data = pickle.load(f)
        
        self.documents = data['documents']
        self.metadatas = data['metadatas']
        self.embedding_dim = data['embedding_dim']
        
        print(f"✅ Loaded {len(self.documents)} documents")
        print(f"   Index type: {'GPU' if hasattr(self.index, 'getDevice') else 'CPU'}")
        print(f"   Total vectors: {self.index.ntotal}")
    
    def search(self, 
               query: str, 
               k: int = 5,
               filter_dict: Optional[Dict] = None) -> List[SearchResult]:
        """
        Search vector database with optional metadata filtering
        
        Args:
            query: Search query
            k: Number of results to return
            filter_dict: Optional metadata filter (e.g., {'type': 'example'})
            
        Returns:
            List of SearchResult objects
        """
        if self.index is None:
            raise ValueError("Index not initialized. Load or create one first.")
        
        # Generate query embedding
        query_embedding = self.model.encode(
            [query],
            convert_to_numpy=True,
            normalize_embeddings=True
        ).astype('float32')
        
        # CRITICAL FIX: Ensure query_embedding is proper 2D shape for FAISS
        # FAISS requires shape (1, dimension) not (dimension,) or other shapes
        if len(query_embedding.shape) == 1:
            # If 1D, reshape to 2D
            query_embedding = query_embedding.reshape(1, -1)
        elif query_embedding.shape[0] != 1:
            # If multiple embeddings returned, take only the first one
            query_embedding = query_embedding[0:1, :]
        
        # Verify dimensions match
        if query_embedding.shape[1] != self.embedding_dim:
            raise ValueError(
                f"Query embedding dimension {query_embedding.shape[1]} "
                f"doesn't match index dimension {self.embedding_dim}"
            )
        
        # Search FAISS index
        # Get more results if filtering to account for filtered out items
        search_k = k * 10 if filter_dict else k
        search_k = min(search_k, self.index.ntotal)  # Don't search for more than available
        
        distances, indices = self.index.search(query_embedding, search_k)
        
        # Convert to SearchResult objects
        results = []
        for idx, (dist, doc_idx) in enumerate(zip(distances[0], indices[0])):
            if doc_idx == -1:  # FAISS returns -1 for invalid indices
                continue
            
            metadata = self.metadatas[doc_idx]
            
            # Apply metadata filter if provided
            if filter_dict:
                match = all(
                    metadata.get(key) == value 
                    for key, value in filter_dict.items()
                )
                if not match:
                    continue
            
            results.append(SearchResult(
                content=self.documents[doc_idx],
                source=metadata.get('source', 'unknown'),
                doc_type=metadata.get('type', 'unknown'),
                category=metadata.get('category', ''),
                chunk_type=metadata.get('chunk_type', ''),
                score=float(dist),
                metadata=metadata,
                index=int(doc_idx)
            ))
            
            if len(results) >= k:
                break
        
        return results
    
    def search_by_type(self, query: str, doc_type: str, k: int = 3) -> List[SearchResult]:
        """Search for specific document type"""
        return self.search(query, k=k, filter_dict={'type': doc_type})
    
    def search_by_category(self, query: str, category: str, k: int = 3) -> List[SearchResult]:
        """Search within a specific category"""
        return self.search(query, k=k, filter_dict={'category': category})
    
    def search_code_only(self, query: str, k: int = 3) -> List[SearchResult]:
        """Search only code chunks"""
        return self.search(query, k=k, filter_dict={'chunk_type': 'code'})
    
    def search_examples(self, query: str, difficulty: Optional[str] = None, k: int = 3) -> List[SearchResult]:
        """Search examples with optional difficulty filter"""
        filter_dict = {'type': 'example'}
        if difficulty:
            filter_dict['difficulty'] = difficulty
        return self.search(query, k=k, filter_dict=filter_dict)
    
    def hybrid_search(self, query: str, k: int = 5) -> Dict[str, List[SearchResult]]:
        """
        Perform hybrid search across multiple strategies
        
        Returns:
            Dictionary with results by strategy
        """
        return {
            'general': self.search(query, k=k),
            'code': self.search_code_only(query, k=k),
            'examples': self.search_by_type(query, 'example', k=k),
            'concepts': self.search_by_type(query, 'concept', k=k)
        }
    
    def get_statistics(self) -> Dict:
        """Get statistics about the vector database"""
        if not self.documents:
            return {}
        
        # Count by type
        types = {}
        categories = {}
        chunk_types = {}
        sources = {}
        
        for metadata in self.metadatas:
            doc_type = metadata.get('type', 'unknown')
            category = metadata.get('category', 'unknown')
            chunk_type = metadata.get('chunk_type', 'unknown')
            source = metadata.get('source', 'unknown')
            
            types[doc_type] = types.get(doc_type, 0) + 1
            categories[category] = categories.get(category, 0) + 1
            chunk_types[chunk_type] = chunk_types.get(chunk_type, 0) + 1
            sources[source] = sources.get(source, 0) + 1
        
        return {
            'total_documents': len(self.documents),
            'embedding_dimension': self.embedding_dim,
            'index_size': self.index.ntotal if self.index else 0,
            'by_type': types,
            'by_category': categories,
            'by_chunk_type': chunk_types,
            'unique_sources': len(sources),
            'top_sources': sorted(sources.items(), key=lambda x: x[1], reverse=True)[:10]
        }
    
    def print_statistics(self):
        """Print formatted statistics"""
        stats = self.get_statistics()
        
        if not stats:
            print("No statistics available")
            return
        
        print(f"\n{'='*70}")
        print("VECTOR DATABASE STATISTICS")
        print(f"{'='*70}")
        
        print(f"\n📊 Total Documents: {stats['total_documents']}")
        print(f"   Embedding Dimension: {stats['embedding_dimension']}")
        print(f"   Index Size: {stats['index_size']}")
        
        print(f"\n📁 By Type:")
        for doc_type, count in stats['by_type'].items():
            percentage = (count / stats['total_documents'] * 100)
            print(f"  {doc_type:15} {count:5} ({percentage:5.1f}%)")
        
        print(f"\n🏷️  By Category:")
        sorted_cats = sorted(stats['by_category'].items(), key=lambda x: x[1], reverse=True)[:10]
        for category, count in sorted_cats:
            print(f"  {category:20} {count:5}")
        
        print(f"\n💡 By Chunk Type:")
        for chunk_type, count in stats['by_chunk_type'].items():
            percentage = (count / stats['total_documents'] * 100)
            print(f"  {chunk_type:15} {count:5} ({percentage:5.1f}%)")
        
        print(f"\n📄 Unique Sources: {stats['unique_sources']}")
    
    def _print_creation_stats(self, chunks: List[Dict]):
        """Print creation statistics"""
        print(f"\n{'='*70}")
        print("DATABASE CREATION SUMMARY")
        print(f"{'='*70}")
        
        types = {}
        for chunk in chunks:
            doc_type = chunk.get('type', chunk.get('doc_type', 'unknown'))
            types[doc_type] = types.get(doc_type, 0) + 1
        
        print(f"\n📈 Documents by type:")
        for doc_type, count in types.items():
            print(f"   {doc_type}: {count}")


def load_all_chunks(base_dir: str = ".") -> List[Dict]:
    """
    Load all chunk files from directory
    
    Args:
        base_dir: Base directory containing JSON files
        
    Returns:
        Combined list of all chunks
    """
    base_path = Path(base_dir)
    
    chunk_files = [
        'processed_examples.json',
        'processed_language_spec.json',
        'processed_concepts.json',
        'processed_ergoscript_docs.json'
    ]
    
    all_chunks = []
    
    print(f"\n{'='*70}")
    print("LOADING CHUNK FILES")
    print(f"{'='*70}\n")
    
    for filename in chunk_files:
        file_path = base_path / filename
        
        if not file_path.exists():
            print(f"⚠️  Skipping {filename} (not found)")
            continue
        
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            # Handle different file structures
            if isinstance(data, dict):
                # Flatten if organized by type
                for doc_type, chunks in data.items():
                    if isinstance(chunks, list):
                        all_chunks.extend(chunks)
                        print(f"✅ Loaded {len(chunks)} chunks from {filename} ({doc_type})")
            elif isinstance(data, list):
                all_chunks.extend(data)
                print(f"✅ Loaded {len(data)} chunks from {filename}")
                
        except Exception as e:
            print(f"❌ Error loading {filename}: {e}")
    
    print(f"\n📊 Total chunks loaded: {len(all_chunks)}")
    return all_chunks


def main():
    """Standalone vector database creation and testing"""
    import sys
    
    print("="*70)
    print("ERGOSCRIPT FAISS VECTOR DATABASE")
    print("="*70)
    
    # Default to current directory
    chunks_dir = sys.argv[1] if len(sys.argv) > 1 else "."
    action = sys.argv[2] if len(sys.argv) > 2 else 'create'
    model = sys.argv[3] if len(sys.argv) > 3 else 'lightweight'
    
    print(f"\n📁 Working directory: {os.path.abspath(chunks_dir)}")
    print(f"🎬 Action: {action}")
    print(f"🤖 Model: {model}")
    
    if model == 'best_overall':
        print(f"\n⚠️  WARNING: 'best_overall' uses ~2GB RAM. Use 'lightweight' for low memory.")
        print(f"   Recommended: 'lightweight' or 'best_code' for most systems")
    
    # Initialize vector DB
    vector_db = ErgoScriptVectorDB(
        persist_directory="./faiss_db",
        model_name=model,
        device=None  # Auto-detect
    )
    
    try:
        if action == 'create':
            # Load all chunks
            all_chunks = load_all_chunks(chunks_dir)
            
            if not all_chunks:
                print("\n❌ No chunks found!")
                print("\nMake sure you have these files in the directory:")
                print("  - processed_examples.json")
                print("  - processed_language_spec.json")
                print("  - processed_concepts.json")
                print("  - processed_ergoscript_docs.json")
                return
            
            # Create vector database
            print(f"\n🚀 Creating vector database with {model} embeddings...")
            print(f"💡 Using memory-optimized processing...")
            vector_db.create_vectorstore(all_chunks, batch_size=8)
            
            # Print statistics
            vector_db.print_statistics()
            
            print(f"\n{'='*70}")
            print("✅ VECTOR DATABASE CREATED SUCCESSFULLY!")
            print(f"{'='*70}")
            print(f"\nYou can now use the database for searches:")
            print(f"  python vector_db.py . search")
            
        elif action == 'load':
            # Load existing database
            vector_db.load()
            vector_db.print_statistics()
            
        elif action == 'search':
            # Load and perform test searches
            print("\n⏳ Loading vector database...")
            vector_db.load()
            
            test_queries = [
                "How do I create a simple spending condition?",
                "What is a Box in ErgoScript?",
                "Show me an example of a token sale contract",
                "How to use sigmaProp?",
                "Explain UTXO model in Ergo"
            ]
            
            print(f"\n{'='*70}")
            print("TEST SEARCHES")
            print(f"{'='*70}")
            
            for query in test_queries:
                print(f"\n🔍 Query: {query}")
                results = vector_db.search(query, k=3)
                
                for i, result in enumerate(results, 1):
                    print(f"\n  Result {i} (score: {result.score:.4f}):")
                    print(f"    Source: {result.source}")
                    print(f"    Type: {result.doc_type} / {result.chunk_type}")
                    print(f"    Category: {result.category}")
                    preview = result.content[:200].replace('\n', ' ')
                    print(f"    Preview: {preview}...")
        
        else:
            print(f"❌ Unknown action: {action}")
            print("\nAvailable actions: create, load, search")
            
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == '__main__':
    main()