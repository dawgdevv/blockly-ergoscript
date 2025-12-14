"""
Advanced Chunking Strategy for ErgoScript Documentation

Implements intelligent chunking that preserves code structure, maintains context,
and optimizes chunks for RAG retrieval.
"""

import re
from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass
from enum import Enum


class ChunkType(Enum):
    """Types of content chunks"""
    CODE = "code"
    EXPLANATION = "explanation"
    DEFINITION = "definition"
    CONCEPT = "concept"
    EXAMPLE = "example"
    TEXT = "text"


@dataclass
class ChunkMetadata:
    """Metadata for a chunk"""
    chunk_type: str
    has_code: bool = False
    code_language: Optional[str] = None
    parent_section: Optional[str] = None
    related_concepts: List[str] = None
    
    def __post_init__(self):
        if self.related_concepts is None:
            self.related_concepts = []


class ErgoScriptChunker:
    """
    Intelligent chunker for ErgoScript documentation
    
    Features:
    - Preserves code block integrity
    - Maintains semantic relationships
    - Extracts key concepts and terms
    - Optimizes chunk sizes for embedding models
    """
    
    # ErgoScript-specific keywords and concepts
    ERGOSCRIPT_KEYWORDS = {
        'types': ['Box', 'Context', 'GroupElement', 'SigmaProp', 'AvlTree', 
                 'Coll', 'Option', 'BigInt', 'Long', 'Int'],
        'functions': ['OUTPUTS', 'INPUTS', 'SELF', 'HEIGHT', 'sigmaProp',
                     'allOf', 'anyOf', 'atLeast', 'blake2b256', 'sha256'],
        'operators': ['&&', '||', '==', '!=', '>=', '<=', '=>'],
        'concepts': ['UTXO', 'guard script', 'sigma protocol', 'NIZKPoK',
                    'registers', 'tokens', 'spending condition']
    }
    
    def __init__(self, 
                 chunk_size: int = 1000, 
                 chunk_overlap: int = 200,
                 code_chunk_size: int = 500,
                 preserve_code_blocks: bool = True):
        """
        Initialize chunker with configurable parameters
        
        Args:
            chunk_size: Target size for text chunks
            chunk_overlap: Overlap between consecutive chunks
            code_chunk_size: Maximum size for code chunks
            preserve_code_blocks: Keep code blocks intact
        """
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.code_chunk_size = code_chunk_size
        self.preserve_code_blocks = preserve_code_blocks
    
    def chunk_document(self, doc: Dict) -> List[Dict]:
        """
        Chunk a document based on its type
        
        Args:
            doc: Document dictionary with 'type' and 'content' keys
            
        Returns:
            List of chunked documents with metadata
        """
        doc_type = doc.get('type', doc.get('doc_type', 'text'))
        
        if doc_type == 'example':
            return self._chunk_example(doc)
        elif doc_type == 'language_spec':
            return self._chunk_lang_spec(doc)
        elif doc_type == 'concept':
            return self._chunk_concept(doc)
        else:
            return self._chunk_generic(doc)
    
    def chunk_all(self, documents: List[Dict]) -> List[Dict]:
        """
        Chunk multiple documents
        
        Args:
            documents: List of documents to chunk
            
        Returns:
            List of all chunks from all documents
        """
        all_chunks = []
        for doc in documents:
            chunks = self.chunk_document(doc)
            all_chunks.extend(chunks)
        return all_chunks
    
    def _chunk_example(self, doc: Dict) -> List[Dict]:
        """
        Chunk example contracts - preserve code structure
        
        Strategy:
        - Keep complete code blocks together
        - Separate explanatory text
        - Maintain code-explanation relationships
        """
        chunks = []
        content = doc['content']
        parent_section = doc.get('section', doc.get('source', 'unknown'))
        
        # Extract code blocks with their positions
        code_blocks = self._extract_code_blocks(content)
        
        if not code_blocks:
            # No code blocks, treat as regular text
            return self._chunk_text(doc, ChunkType.EXPLANATION)
        
        # Process content between code blocks
        last_end = 0
        
        for i, (start, end, lang, code) in enumerate(code_blocks):
            # Text before code block
            if start > last_end:
                text_before = content[last_end:start].strip()
                if text_before:
                    text_chunks = self._split_text(text_before, self.chunk_size, self.chunk_overlap)
                    for j, chunk_text in enumerate(text_chunks):
                        chunks.append(self._create_chunk(
                            doc, chunk_text, ChunkType.EXPLANATION,
                            chunk_id=f"{i}-pre-{j}",
                            parent_section=parent_section,
                            next_code_preview=code[:100] if code else None
                        ))
            
            # Code block itself
            if self.preserve_code_blocks and len(code) <= self.code_chunk_size:
                # Keep entire code block together
                chunks.append(self._create_chunk(
                    doc, f"```{lang}\n{code}\n```", ChunkType.CODE,
                    chunk_id=f"{i}-code",
                    parent_section=parent_section,
                    has_code=True,
                    code_language=lang,
                    related_concepts=self._extract_concepts(code)
                ))
            else:
                # Split large code blocks intelligently
                code_chunks = self._split_code(code, lang)
                for j, code_chunk in enumerate(code_chunks):
                    chunks.append(self._create_chunk(
                        doc, f"```{lang}\n{code_chunk}\n```", ChunkType.CODE,
                        chunk_id=f"{i}-code-{j}",
                        parent_section=parent_section,
                        has_code=True,
                        code_language=lang
                    ))
            
            last_end = end
        
        # Text after last code block
        if last_end < len(content):
            text_after = content[last_end:].strip()
            if text_after:
                text_chunks = self._split_text(text_after, self.chunk_size, self.chunk_overlap)
                for j, chunk_text in enumerate(text_chunks):
                    chunks.append(self._create_chunk(
                        doc, chunk_text, ChunkType.EXPLANATION,
                        chunk_id=f"post-{j}",
                        parent_section=parent_section
                    ))
        
        return chunks
    
    def _chunk_lang_spec(self, doc: Dict) -> List[Dict]:
        """
        Chunk language specification - keep definitions intact
        
        Strategy:
        - Keep method signatures with their descriptions
        - Group related type definitions
        - Maintain hierarchical structure
        """
        chunks = []
        content = doc['content']
        parent_section = doc.get('section', 'unknown')
        
        # Check for code blocks (method definitions)
        code_blocks = self._extract_code_blocks(content)
        
        if code_blocks:
            # Process definitions with their explanations
            last_end = 0
            
            for i, (start, end, lang, code) in enumerate(code_blocks):
                # Get text before and after code block
                text_before = content[last_end:start].strip()
                
                # Look ahead for explanation after code
                next_start = code_blocks[i + 1][0] if i + 1 < len(code_blocks) else len(content)
                text_after = content[end:next_start].strip()
                
                # Combine definition with immediate context
                definition_content = ""
                if text_before and len(text_before) < 300:
                    definition_content += text_before + "\n\n"
                
                definition_content += f"```{lang}\n{code}\n```"
                
                if text_after and len(text_after) < 500:
                    definition_content += "\n\n" + text_after
                    last_end = next_start
                else:
                    last_end = end
                
                # Create definition chunk
                chunks.append(self._create_chunk(
                    doc, definition_content, ChunkType.DEFINITION,
                    chunk_id=f"def-{i}",
                    parent_section=parent_section,
                    has_code=True,
                    code_language=lang,
                    related_concepts=self._extract_concepts(code)
                ))
                
                # If text_after was too long, chunk it separately
                if text_after and len(text_after) >= 500:
                    text_chunks = self._split_text(text_after, self.chunk_size, self.chunk_overlap)
                    for j, chunk_text in enumerate(text_chunks):
                        chunks.append(self._create_chunk(
                            doc, chunk_text, ChunkType.EXPLANATION,
                            chunk_id=f"def-{i}-exp-{j}",
                            parent_section=parent_section
                        ))
                    last_end = next_start
        else:
            # No code blocks, chunk as structured text
            chunks = self._chunk_structured_text(doc)
        
        return chunks
    
    def _chunk_concept(self, doc: Dict) -> List[Dict]:
        """
        Chunk conceptual content - maintain logical flow
        
        Strategy:
        - Split at paragraph boundaries
        - Keep related paragraphs together
        - Preserve section context
        """
        return self._chunk_structured_text(doc)
    
    def _chunk_generic(self, doc: Dict) -> List[Dict]:
        """Chunk generic content"""
        return self._chunk_text(doc, ChunkType.TEXT)
    
    def _chunk_structured_text(self, doc: Dict) -> List[Dict]:
        """Chunk text while preserving structure"""
        content = doc['content']
        chunks = []
        
        # Split by headers first
        sections = self._split_by_markdown_headers(content)
        
        for section_header, section_content in sections:
            if not section_content.strip():
                continue
            
            # Further split large sections
            text_chunks = self._split_text(section_content, self.chunk_size, self.chunk_overlap)
            
            for i, chunk_text in enumerate(text_chunks):
                # Add header context to first chunk
                if i == 0 and section_header:
                    chunk_text = f"{section_header}\n\n{chunk_text}"
                
                chunks.append(self._create_chunk(
                    doc, chunk_text, ChunkType.CONCEPT,
                    chunk_id=f"{section_header}-{i}",
                    parent_section=section_header or doc.get('section'),
                    related_concepts=self._extract_concepts(chunk_text)
                ))
        
        return chunks
    
    def _chunk_text(self, doc: Dict, chunk_type: ChunkType) -> List[Dict]:
        """Simple text chunking"""
        content = doc['content']
        text_chunks = self._split_text(content, self.chunk_size, self.chunk_overlap)
        
        return [
            self._create_chunk(doc, chunk_text, chunk_type, chunk_id=str(i))
            for i, chunk_text in enumerate(text_chunks)
        ]
    
    # Helper methods
    
    def _extract_code_blocks(self, content: str) -> List[Tuple[int, int, str, str]]:
        """
        Extract code blocks with their positions
        
        Returns:
            List of (start_pos, end_pos, language, code_content)
        """
        pattern = r'```(\w+)?\n(.*?)```'
        blocks = []
        
        for match in re.finditer(pattern, content, re.DOTALL):
            start = match.start()
            end = match.end()
            lang = match.group(1) or 'text'
            code = match.group(2).strip()
            blocks.append((start, end, lang, code))
        
        return blocks
    
    def _split_text(self, text: str, max_size: int, overlap: int) -> List[str]:
        """
        Split text into chunks with overlap
        
        Strategy:
        - Split at paragraph boundaries
        - Fall back to sentence boundaries
        - Ensure overlap for context
        """
        if len(text) <= max_size:
            return [text]
        
        chunks = []
        paragraphs = text.split('\n\n')
        current_chunk = ""
        
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            
            # If single paragraph is too large, split by sentences
            if len(para) > max_size:
                sentences = re.split(r'(?<=[.!?])\s+', para)
                for sentence in sentences:
                    if len(current_chunk) + len(sentence) <= max_size:
                        current_chunk += sentence + " "
                    else:
                        if current_chunk:
                            chunks.append(current_chunk.strip())
                            # Add overlap
                            words = current_chunk.split()
                            overlap_words = words[-min(len(words), overlap // 5):]
                            current_chunk = " ".join(overlap_words) + " " + sentence + " "
                        else:
                            current_chunk = sentence + " "
            else:
                # Try to add paragraph to current chunk
                if len(current_chunk) + len(para) + 2 <= max_size:
                    current_chunk += para + "\n\n"
                else:
                    if current_chunk:
                        chunks.append(current_chunk.strip())
                        # Add overlap
                        words = current_chunk.split()
                        overlap_words = words[-min(len(words), overlap // 5):]
                        current_chunk = " ".join(overlap_words) + "\n\n" + para + "\n\n"
                    else:
                        current_chunk = para + "\n\n"
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        return chunks
    
    def _split_code(self, code: str, language: str) -> List[str]:
        """
        Split large code blocks intelligently
        
        Strategy:
        - Split at function boundaries
        - Keep complete statements together
        """
        if len(code) <= self.code_chunk_size:
            return [code]
        
        chunks = []
        lines = code.split('\n')
        current_chunk = ""
        
        for line in lines:
            if len(current_chunk) + len(line) + 1 <= self.code_chunk_size:
                current_chunk += line + "\n"
            else:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = line + "\n"
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        return chunks
    
    def _split_by_markdown_headers(self, content: str) -> List[Tuple[str, str]]:
        """Split content by markdown headers"""
        sections = []
        lines = content.split('\n')
        current_header = ""
        current_content = ""
        
        for line in lines:
            if line.startswith('#'):
                if current_content:
                    sections.append((current_header, current_content.strip()))
                current_header = line
                current_content = ""
            else:
                current_content += line + "\n"
        
        if current_content:
            sections.append((current_header, current_content.strip()))
        
        return sections
    
    def _extract_concepts(self, text: str) -> List[str]:
        """Extract ErgoScript concepts and keywords from text"""
        concepts = []
        text_lower = text.lower()
        
        for category, keywords in self.ERGOSCRIPT_KEYWORDS.items():
            for keyword in keywords:
                if keyword.lower() in text_lower or keyword in text:
                    concepts.append(keyword)
        
        return list(set(concepts))
    
    def _create_chunk(self, 
                     original_doc: Dict, 
                     content: str, 
                     chunk_type: ChunkType,
                     chunk_id: str = "0",
                     parent_section: Optional[str] = None,
                     has_code: bool = False,
                     code_language: Optional[str] = None,
                     related_concepts: Optional[List[str]] = None,
                     next_code_preview: Optional[str] = None) -> Dict:
        """Create a chunk with metadata"""
        chunk = original_doc.copy()
        chunk.update({
            'content': content,
            'chunk_type': chunk_type.value,
            'chunk_id': chunk_id,
            'parent_section': parent_section or original_doc.get('section'),
            'has_code': has_code,
            'char_count': len(content),
            'word_count': len(content.split())
        })
        
        if code_language:
            chunk['code_language'] = code_language
        
        if related_concepts:
            chunk['related_concepts'] = related_concepts
        
        if next_code_preview:
            chunk['next_code_preview'] = next_code_preview
        
        return chunk


# Utility function for processing entire datasets
def process_documents(documents: List[Dict], 
                     chunk_size: int = 1000,
                     chunk_overlap: int = 200) -> List[Dict]:
    """
    Process a list of documents with optimal chunking
    
    Args:
        documents: List of documents to process
        chunk_size: Target chunk size
        chunk_overlap: Overlap between chunks
        
    Returns:
        List of chunked documents ready for embedding
    """
    chunker = ErgoScriptChunker(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap
    )
    
    return chunker.chunk_all(documents)