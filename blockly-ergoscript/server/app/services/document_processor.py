"""
ErgoScript Documentation Processor for RAG Systems

Processes ErgoScript documentation into structured chunks optimized for
Retrieval-Augmented Generation (RAG) applications.
"""
import os 
import json
import re
from dataclasses import dataclass, asdict
from enum import Enum
from pathlib import Path
from typing import List, Dict, Optional, Tuple

try:
    import PyPDF2
except ImportError:
    PyPDF2 = None


class DocumentType(Enum):
    """Document type enumeration"""
    EXAMPLE = "example"
    LANGUAGE_SPEC = "language_spec"
    CONCEPT = "concept"


class DifficultyLevel(Enum):
    """Difficulty level enumeration"""
    STARTER = "starter"
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    EXPERT = "expert"


@dataclass
class DocumentChunk:
    """Structured document chunk for RAG"""
    source: str
    content: str
    doc_type: str
    category: str
    subcategory: Optional[str] = None
    section: Optional[str] = None
    chunk_id: Optional[int] = None
    difficulty: Optional[str] = None
    
    def to_dict(self) -> Dict:
        """Convert to dictionary, excluding None values"""
        return {k: v for k, v in asdict(self).items() if v is not None}


class ErgoScriptDocProcessor:
    """
    Main processor for ErgoScript documentation
    
    Handles examples, language specifications, and whitepapers,
    converting them into RAG-optimized chunks.
    """
    
    # Category mappings
    EXAMPLE_CATEGORIES = {
        'lock': ['pinLock', 'timedFund'],
        'swap': ['singleChain', 'doubleChain'],
        'token': ['tokenSales', 'selfReplicating'],
        'game': ['headsOrTails'],
        'privacy': ['stealthAddress'],
        'escrow': ['escrow'],
        'basic': ['simpleSend']
    }
    
    SPEC_CATEGORIES = {
        'Data Types': 'types',
        'Primitive Types': 'types',
        'Context Data': 'context',
        'Box type': 'types',
        'GroupElement': 'types',
        'AvlTree': 'types',
        'Option': 'types',
        'Coll': 'types',
        'Predefined global functions': 'functions',
        'Operations and constructs': 'operations',
        'Examples': 'examples'
    }
    
    def __init__(self, max_chunk_size: int = 800, overlap: int = 100):
        """
        Initialize processor with chunking parameters
        
        Args:
            max_chunk_size: Maximum characters per chunk
            overlap: Character overlap between chunks
        """
        self.max_chunk_size = max_chunk_size
        self.overlap = overlap
    
    def load_examples(self, repo_path: str) -> List[Dict]:
        """
        Load all .md files from the examples directory
        
        Args:
            repo_path: Path to examples directory
            
        Returns:
            List of processed example documents
            
        Raises:
            FileNotFoundError: If examples directory doesn't exist
        """
        examples_dir = Path(repo_path)
        
        if not examples_dir.exists():
            raise FileNotFoundError(f"Examples directory not found: {examples_dir}")
        
        examples = []
        for file_path in examples_dir.glob("*.md"):
            content = self._read_file(file_path)
            
            chunk = DocumentChunk(
                source=file_path.name,
                content=content,
                doc_type=DocumentType.EXAMPLE.value,
                category=self._categorize_example(file_path.name),
                difficulty=self._extract_difficulty(content)
            )
            examples.append(chunk.to_dict())
        
        return examples
    
    def process_lang_spec(self, lang_spec_path: str) -> List[Dict]:
        """
        Parse ErgoScript lang-spec.md or lang-spec.md.txt into structured chunks
        
        Args:
            lang_spec_path: Path to language specification file
            
        Returns:
            List of processed language spec chunks
            
        Raises:
            FileNotFoundError: If language spec doesn't exist
        """
        spec_path = Path(lang_spec_path)
        
        # Handle both .md and .md.txt extensions
        if not spec_path.exists():
            # Try alternative extensions
            alternatives = [
                spec_path.with_suffix('.md.txt'),
                spec_path.with_suffix('.txt'),
                Path(str(spec_path) + '.txt')
            ]
            for alt in alternatives:
                if alt.exists():
                    spec_path = alt
                    break
            else:
                raise FileNotFoundError(f"Language spec not found: {lang_spec_path}")
        
        content = self._read_file(spec_path)
        sections = self._split_by_headers(content)
        
        chunks = []
        for section in sections:
            header = section['header'].strip()
            body = section['content'].strip()
            
            if not body:
                continue
            
            category, subcategory = self._infer_lang_category(header)
            sub_chunks = self._split_by_size(body, self.max_chunk_size, self.overlap)
            
            for idx, sub_content in enumerate(sub_chunks):
                chunk = DocumentChunk(
                    source=spec_path.name,
                    content=sub_content,
                    doc_type=DocumentType.LANGUAGE_SPEC.value,
                    category=category,
                    subcategory=subcategory,
                    section=header,
                    chunk_id=idx
                )
                chunks.append(chunk.to_dict())
        
        return chunks
    
    def process_whitepaper(self, whitepaper_path: str) -> List[Dict]:
        """
        Extract and chunk key concepts from ErgoScript whitepaper
        
        Args:
            whitepaper_path: Path to whitepaper PDF
            
        Returns:
            List of processed whitepaper chunks
            
        Raises:
            FileNotFoundError: If whitepaper doesn't exist
            ImportError: If PyPDF2 is not installed
        """
        if PyPDF2 is None:
            raise ImportError("PyPDF2 is required for PDF processing. Install with: pip install PyPDF2")
        
        pdf_path = Path(whitepaper_path)
        
        if not pdf_path.exists():
            raise FileNotFoundError(f"Whitepaper not found: {pdf_path}")
        
        # Extract text from PDF
        full_text = self._extract_pdf_text(pdf_path)
        full_text = self._clean_pdf_text(full_text)
        
        # Split into sections
        sections = self._split_whitepaper_sections(full_text)
        
        chunks = []
        for section in sections:
            header = section.get('header', 'unknown').strip()
            body = section.get('content', '').strip()
            category = section.get('category', 'general')
            
            if not body:
                continue
            
            sub_chunks = self._split_by_size(body, 900, 120)
            
            for idx, sub_content in enumerate(sub_chunks):
                chunk = DocumentChunk(
                    source="ErgoScript_whitepaper.pdf",
                    content=sub_content,
                    doc_type=DocumentType.CONCEPT.value,
                    category=category,
                    section=header,
                    chunk_id=idx
                )
                chunks.append(chunk.to_dict())
        
        return chunks
    
    def process_all(self, examples_dir: str, spec_dir: str, 
                   concepts_dir: str) -> Dict[str, List[Dict]]:
        """
        Process all document types from directories
        
        Args:
            examples_dir: Path to examples directory
            spec_dir: Path to language specification directory
            concepts_dir: Path to concepts directory
            
        Returns:
            Dictionary with processed documents by type
        """
        results = {
            'examples': [],
            'language_spec': [],
            'concepts': []
        }
        
        # Process examples
        try:
            results['examples'] = self.load_examples(examples_dir)
            print(f"✓ Processed {len(results['examples'])} examples")
        except Exception as e:
            print(f"✗ Error processing examples: {e}")
        
        # Process language spec
        try:
            results['language_spec'] = self.process_directory(spec_dir, DocumentType.LANGUAGE_SPEC)
            print(f"✓ Processed {len(results['language_spec'])} language spec chunks")
        except Exception as e:
            print(f"✗ Error processing language spec: {e}")
        
        # Process concepts
        try:
            results['concepts'] = self.process_directory(concepts_dir, DocumentType.CONCEPT)
            print(f"✓ Processed {len(results['concepts'])} concept chunks")
        except Exception as e:
            print(f"✗ Error processing concepts: {e}")
        
        return results
    
    def process_directory(self, directory_path: str, doc_type: DocumentType) -> List[Dict]:
        """
        Process all markdown and text files in a directory
        
        Args:
            directory_path: Path to directory containing documents
            doc_type: Type of documents being processed
            
        Returns:
            List of processed document chunks
        """
        dir_path = Path(directory_path)
        
        if not dir_path.exists():
            raise FileNotFoundError(f"Directory not found: {dir_path}")
        
        all_chunks = []
        
        # Process markdown and text files
        for pattern in ["*.md", "*.txt", "*.md.txt"]:
            for file_path in dir_path.glob(pattern):
                try:
                    content = self._read_file(file_path)
                    
                    if doc_type == DocumentType.LANGUAGE_SPEC:
                        chunks = self._process_spec_file(file_path, content)
                    elif doc_type == DocumentType.CONCEPT:
                        chunks = self._process_concept_file(file_path, content)
                    else:
                        chunks = self._process_generic_file(file_path, content, doc_type)
                    
                    all_chunks.extend(chunks)
                    print(f"  - Processed {file_path.name}: {len(chunks)} chunks")
                    
                except Exception as e:
                    print(f"  ✗ Error processing {file_path.name}: {e}")
        
        # Process PDF files in concepts directory
        if doc_type == DocumentType.CONCEPT:
            for file_path in dir_path.glob("*.pdf"):
                try:
                    chunks = self._process_pdf_file(file_path)
                    all_chunks.extend(chunks)
                    print(f"  - Processed {file_path.name}: {len(chunks)} chunks")
                except Exception as e:
                    print(f"  ✗ Error processing {file_path.name}: {e}")
        
        return all_chunks
    
    def _process_pdf_file(self, file_path: Path) -> List[Dict]:
        """Process a PDF file"""
        if PyPDF2 is None:
            raise ImportError("PyPDF2 is required for PDF processing. Install with: pip install PyPDF2")
        
        # Extract text from PDF
        full_text = self._extract_pdf_text(file_path)
        full_text = self._clean_pdf_text(full_text)
        
        # Split into sections
        sections = self._split_whitepaper_sections(full_text)
        
        chunks = []
        for section in sections:
            header = section.get('header', 'unknown').strip()
            body = section.get('content', '').strip()
            category = section.get('category', 'general')
            
            if not body:
                continue
            
            sub_chunks = self._split_by_size(body, 900, 120)
            
            for idx, sub_content in enumerate(sub_chunks):
                chunk = DocumentChunk(
                    source=file_path.name,
                    content=sub_content,
                    doc_type=DocumentType.CONCEPT.value,
                    category=category,
                    section=header,
                    chunk_id=idx
                )
                chunks.append(chunk.to_dict())
        
        return chunks
    
    def _process_spec_file(self, file_path: Path, content: str) -> List[Dict]:
        """Process a language specification file"""
        sections = self._split_by_headers(content)
        chunks = []
        
        for section in sections:
            header = section['header'].strip()
            body = section['content'].strip()
            
            if not body:
                continue
            
            category, subcategory = self._infer_lang_category(header)
            sub_chunks = self._split_by_size(body, self.max_chunk_size, self.overlap)
            
            for idx, sub_content in enumerate(sub_chunks):
                chunk = DocumentChunk(
                    source=file_path.name,
                    content=sub_content,
                    doc_type=DocumentType.LANGUAGE_SPEC.value,
                    category=category,
                    subcategory=subcategory,
                    section=header,
                    chunk_id=idx
                )
                chunks.append(chunk.to_dict())
        
        return chunks
    
    def _process_concept_file(self, file_path: Path, content: str) -> List[Dict]:
        """Process a concept/whitepaper file"""
        sections = self._split_by_headers(content)
        
        if not sections or len(sections) == 1:
            # No clear sections, split by size
            category = self._detect_concept_category(content)
            sub_chunks = self._split_by_size(content, 900, 120)
            
            return [
                DocumentChunk(
                    source=file_path.name,
                    content=sub_content,
                    doc_type=DocumentType.CONCEPT.value,
                    category=category,
                    chunk_id=idx
                ).to_dict()
                for idx, sub_content in enumerate(sub_chunks)
            ]
        
        # Process by sections
        chunks = []
        for section in sections:
            header = section['header'].strip()
            body = section['content'].strip()
            
            if not body:
                continue
            
            category = self._detect_concept_category(body)
            sub_chunks = self._split_by_size(body, 900, 120)
            
            for idx, sub_content in enumerate(sub_chunks):
                chunk = DocumentChunk(
                    source=file_path.name,
                    content=sub_content,
                    doc_type=DocumentType.CONCEPT.value,
                    category=category,
                    section=header if header else None,
                    chunk_id=idx
                )
                chunks.append(chunk.to_dict())
        
        return chunks
    
    def _process_generic_file(self, file_path: Path, content: str, 
                             doc_type: DocumentType) -> List[Dict]:
        """Process a generic markdown file"""
        chunks = self._split_by_size(content, self.max_chunk_size, self.overlap)
        
        return [
            DocumentChunk(
                source=file_path.name,
                content=chunk_content,
                doc_type=doc_type.value,
                category='general',
                chunk_id=idx
            ).to_dict()
            for idx, chunk_content in enumerate(chunks)
        ]
    
    # Private helper methods
    
    @staticmethod
    def _read_file(file_path: Path) -> str:
        """Read file content with UTF-8 encoding"""
        with open(file_path, 'r', encoding='utf-8') as f:
            return f.read()
    
    @staticmethod
    def _extract_pdf_text(pdf_path: Path) -> str:
        """Extract text from PDF file"""
        with open(pdf_path, 'rb') as f:
            reader = PyPDF2.PdfReader(f)
            pages_text = []
            
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    pages_text.append(text)
        
        return '\n'.join(pages_text)
    
    @staticmethod
    def _extract_difficulty(content: str) -> str:
        """Extract difficulty level from content"""
        content_lower = content.lower()
        
        for level in DifficultyLevel:
            if level.value in content_lower:
                return level.value
        
        return DifficultyLevel.STARTER.value
    
    @classmethod
    def _categorize_example(cls, filename: str) -> str:
        """Categorize example by filename"""
        for category, keywords in cls.EXAMPLE_CATEGORIES.items():
            if any(kw in filename for kw in keywords):
                return category
        return 'general'
    
    def _split_by_headers(self, content: str) -> List[Dict]:
        """Split markdown content by headers"""
        sections = []
        lines = content.split('\n')
        current_section = None
        
        for line in lines:
            # Detect header levels
            if line.startswith('## '):
                if current_section and current_section['content'].strip():
                    sections.append(current_section)
                
                header = line.replace('## ', '').strip()
                current_section = {
                    'header': header,
                    'content': line + '\n',
                    'level': 2
                }
            elif line.startswith('### ') or line.startswith('#### '):
                if current_section is None:
                    current_section = {'header': '', 'content': '', 'level': 2}
                current_section['content'] += line + '\n'
            else:
                if current_section is None:
                    current_section = {'header': '', 'content': '', 'level': 2}
                current_section['content'] += line + '\n'
        
        if current_section and current_section['content'].strip():
            sections.append(current_section)
        
        return sections
    
    @classmethod
    def _infer_lang_category(cls, header: str) -> Tuple[str, str]:
        """Infer category and subcategory from header"""
        category = cls.SPEC_CATEGORIES.get(header, 'general')
        subcategory = header if category != 'general' else ''
        return category, subcategory
    
    def _split_by_size(self, text: str, max_chars: int, overlap: int) -> List[str]:
        """
        Split text into chunks by size with overlap
        
        Args:
            text: Text to split
            max_chars: Maximum characters per chunk
            overlap: Character overlap between chunks
            
        Returns:
            List of text chunks
        """
        if len(text) <= max_chars:
            return [text]
        
        chunks = []
        start = 0
        
        while start < len(text):
            end = start + max_chars
            
            # Try to break at sentence boundary
            if end < len(text):
                # Look for sentence end within last 100 chars
                chunk_text = text[start:end]
                last_period = chunk_text.rfind('. ')
                last_newline = chunk_text.rfind('\n')
                
                break_point = max(last_period, last_newline)
                if break_point > max_chars * 0.7:  # At least 70% of max size
                    end = start + break_point + 1
            
            chunks.append(text[start:end].strip())
            start = end - overlap if end < len(text) else end
        
        return chunks
    
    @staticmethod
    def _clean_pdf_text(text: str) -> str:
        """Clean PDF extraction artifacts"""
        # Remove excessive whitespace
        text = re.sub(r'\s+', ' ', text)
        # Remove page numbers (simple pattern)
        text = re.sub(r'\n\d+\n', '\n', text)
        # Fix common PDF artifacts
        text = text.replace('ﬁ', 'fi').replace('ﬂ', 'fl')
        return text.strip()
    
    def _split_whitepaper_sections(self, text: str) -> List[Dict]:
        """Split whitepaper into semantic sections"""
        sections = []
        paragraphs = text.split('\n\n')
        
        current_section = ''
        current_category = 'general'
        
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            
            # Detect section headers (simple heuristic)
            if len(para) < 100 and para[0].isupper():
                if current_section:
                    sections.append({
                        'header': 'Section',
                        'content': current_section,
                        'category': current_category
                    })
                current_section = para + '\n\n'
                current_category = self._detect_whitepaper_category(para)
            else:
                current_section += para + '\n\n'
                
                # Split if too large
                if len(current_section) > 1000:
                    sections.append({
                        'header': 'Section',
                        'content': current_section,
                        'category': current_category
                    })
                    current_section = ''
        
        if current_section:
            sections.append({
                'header': 'Section',
                'content': current_section,
                'category': current_category
            })
        
        return sections
    
    @staticmethod
    def _detect_whitepaper_category(text: str) -> str:
        """Detect category from whitepaper text"""
        text_lower = text.lower()
        
        if 'σ-protocol' in text or 'sigma protocol' in text_lower:
            return 'sigma_protocols'
        elif 'self-replicating' in text_lower:
            return 'self_replication'
        elif 'example' in text_lower:
            return 'examples'
        elif 'context' in text_lower:
            return 'context'
        return 'theory'
    
    @staticmethod
    def _detect_concept_category(text: str) -> str:
        """Detect category from concept text"""
        text_lower = text.lower()
        
        # Check for specific ErgoScript concepts
        if any(term in text_lower for term in ['σ-protocol', 'sigma protocol', 'cryptographic']):
            return 'sigma_protocols'
        elif any(term in text_lower for term in ['utxo', 'box', 'transaction']):
            return 'blockchain'
        elif any(term in text_lower for term in ['contract', 'guard script', 'spending']):
            return 'smart_contracts'
        elif any(term in text_lower for term in ['self-replicating', 'self replicating']):
            return 'self_replication'
        elif any(term in text_lower for term in ['nizk', 'zero-knowledge', 'proof']):
            return 'cryptography'
        elif 'context' in text_lower:
            return 'context'
        elif 'example' in text_lower:
            return 'examples'
        
        return 'general'


def main():
    """Example usage"""
    # Define your paths
    BASE_PATH = r"C:\Users\devri\OneDrive\Desktop\ergo_bot\rag-database"
    
    EXAMPLES_DIR = os.path.join(BASE_PATH, "examples")
    SPEC_DIR = os.path.join(BASE_PATH, "language-spec")
    CONCEPTS_DIR = os.path.join(BASE_PATH, "concepts")
    
    # Initialize processor
    processor = ErgoScriptDocProcessor(max_chunk_size=800, overlap=100)
    
    print("=" * 60)
    print("ErgoScript Documentation Processor")
    print("=" * 60)
    
    try:
        # Process all documents
        results = processor.process_all(
            examples_dir=EXAMPLES_DIR,
            spec_dir=SPEC_DIR,
            concepts_dir=CONCEPTS_DIR
        )
        
        # Calculate totals
        total_chunks = sum(len(chunks) for chunks in results.values())
        
        print("\n" + "=" * 60)
        print("Processing Summary")
        print("=" * 60)
        print(f"Total chunks generated: {total_chunks}")
        print(f"  - Examples: {len(results['examples'])}")
        print(f"  - Language Spec: {len(results['language_spec'])}")
        print(f"  - Concepts: {len(results['concepts'])}")
        
        # Save results
        output_file = 'processed_ergoscript_docs.json'
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(results, f, indent=2, ensure_ascii=False)
        
        print(f"\n✓ Results saved to: {output_file}")
        
        # Optional: Save separate files for each type
        for doc_type, chunks in results.items():
            if chunks:
                type_file = f'processed_{doc_type}.json'
                with open(type_file, 'w', encoding='utf-8') as f:
                    json.dump(chunks, f, indent=2, ensure_ascii=False)
                print(f"✓ {doc_type.capitalize()} saved to: {type_file}")
        
    except Exception as e:
        print(f"\n✗ Error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == '__main__':
    main()