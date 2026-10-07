"""
TAYO Document Parser
Handles ingestion and text extraction from PDF, DOCX, and TXT files
with page/paragraph anchor tracking for evidence provenance.
"""

import io
import re
from typing import Any

from pydantic import BaseModel, Field


class DocumentPage(BaseModel):
    page_number: int
    text: str
    char_count: int


class DocumentParseResult(BaseModel):
    filename: str
    document_type: str  # PDF, DOCX, TXT
    raw_text: str
    total_pages: int
    char_count: int
    pages: list[DocumentPage] = Field(default_factory=list)
    extraction_metadata: dict[str, Any] = Field(default_factory=dict)


class DocumentParser:
    """Robust document parser supporting multi-format ingestion."""

    @staticmethod
    def clean_text(text: str) -> str:
        """Normalize whitespace, control characters, and line endings."""
        if not text:
            return ""
        # Normalize carriage returns
        text = text.replace("\r\n", "\n").replace("\r", "\n")
        # Remove null characters and non-printable control characters (except newline/tab)
        text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)
        # Normalize multiple blank lines to double newlines
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    @classmethod
    def parse_pdf(cls, file_bytes: bytes, filename: str = "document.pdf") -> DocumentParseResult:
        """Extract text page-by-page from PDF using pypdf."""
        import pypdf

        pages: list[DocumentPage] = []
        combined_text_parts: list[str] = []

        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            total_pages = len(reader.pages)

            for idx, page in enumerate(reader.pages):
                page_num = idx + 1
                page_text = page.extract_text() or ""
                cleaned_page_text = cls.clean_text(page_text)
                pages.append(
                    DocumentPage(
                        page_number=page_num,
                        text=cleaned_page_text,
                        char_count=len(cleaned_page_text),
                    )
                )
                if cleaned_page_text:
                    combined_text_parts.append(cleaned_page_text)

            combined_text = "\n\n".join(combined_text_parts)
            return DocumentParseResult(
                filename=filename,
                document_type="PDF",
                raw_text=combined_text,
                total_pages=total_pages,
                char_count=len(combined_text),
                pages=pages,
                extraction_metadata={"pdf_encrypted": reader.is_encrypted},
            )
        except Exception as e:
            # Fallback for corrupted/unparseable PDF
            fallback_text = cls.clean_text(file_bytes.decode("utf-8", errors="ignore"))
            return DocumentParseResult(
                filename=filename,
                document_type="PDF",
                raw_text=fallback_text,
                total_pages=1,
                char_count=len(fallback_text),
                pages=[DocumentPage(page_number=1, text=fallback_text, char_count=len(fallback_text))],
                extraction_metadata={"fallback_used": True, "error": str(e)},
            )

    @classmethod
    def parse_docx(cls, file_bytes: bytes, filename: str = "document.docx") -> DocumentParseResult:
        """Extract paragraphs and tables from Microsoft Word DOCX files."""
        import docx

        try:
            doc = docx.Document(io.BytesIO(file_bytes))
            text_parts: list[str] = []

            for paragraph in doc.paragraphs:
                p_text = cls.clean_text(paragraph.text)
                if p_text:
                    text_parts.append(p_text)

            for table in doc.tables:
                for row in table.rows:
                    row_cells = [cls.clean_text(cell.text) for cell in row.cells if cell.text.strip()]
                    if row_cells:
                        text_parts.append(" | ".join(row_cells))

            combined_text = "\n\n".join(text_parts)
            return DocumentParseResult(
                filename=filename,
                document_type="DOCX",
                raw_text=combined_text,
                total_pages=1,
                char_count=len(combined_text),
                pages=[DocumentPage(page_number=1, text=combined_text, char_count=len(combined_text))],
                extraction_metadata={"paragraph_count": len(doc.paragraphs), "table_count": len(doc.tables)},
            )
        except Exception as e:
            fallback_text = cls.clean_text(file_bytes.decode("utf-8", errors="ignore"))
            return DocumentParseResult(
                filename=filename,
                document_type="DOCX",
                raw_text=fallback_text,
                total_pages=1,
                char_count=len(fallback_text),
                pages=[DocumentPage(page_number=1, text=fallback_text, char_count=len(fallback_text))],
                extraction_metadata={"fallback_used": True, "error": str(e)},
            )

    @classmethod
    def parse_txt(cls, file_bytes: bytes, filename: str = "document.txt") -> DocumentParseResult:
        """Extract text from plain text or markdown files with encoding detection."""
        for encoding in ["utf-8", "utf-8-sig", "latin-1", "cp1252"]:
            try:
                decoded = file_bytes.decode(encoding)
                cleaned = cls.clean_text(decoded)
                return DocumentParseResult(
                    filename=filename,
                    document_type="TXT",
                    raw_text=cleaned,
                    total_pages=1,
                    char_count=len(cleaned),
                    pages=[DocumentPage(page_number=1, text=cleaned, char_count=len(cleaned))],
                    extraction_metadata={"encoding": encoding},
                )
            except UnicodeDecodeError:
                continue

        # Final fallback with replace
        fallback = cls.clean_text(file_bytes.decode("utf-8", errors="replace"))
        return DocumentParseResult(
            filename=filename,
            document_type="TXT",
            raw_text=fallback,
            total_pages=1,
            char_count=len(fallback),
            pages=[DocumentPage(page_number=1, text=fallback, char_count=len(fallback))],
            extraction_metadata={"encoding": "utf-8-replace"},
        )

    @classmethod
    def parse(cls, file_bytes: bytes, filename: str) -> DocumentParseResult:
        """Route to appropriate parser based on file extension."""
        lower_name = filename.lower()
        if lower_name.endswith(".pdf"):
            return cls.parse_pdf(file_bytes, filename)
        elif lower_name.endswith(".docx") or lower_name.endswith(".doc"):
            return cls.parse_docx(file_bytes, filename)
        else:
            return cls.parse_txt(file_bytes, filename)
