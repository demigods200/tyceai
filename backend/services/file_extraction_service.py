import json
import logging
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

from docling.backend.docling_parse_v2_backend import DoclingParseV2DocumentBackend
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode
from docling.document_converter import DocumentConverter, PdfFormatOption, WordFormatOption
from docling.pipeline.simple_pipeline import SimplePipeline
from docling.pipeline.standard_pdf_pipeline import StandardPdfPipeline
from fastapi import HTTPException, UploadFile

from models.tiptap.node import Document
from utils.files import TyceFile

logger = logging.getLogger(__name__)

class FileExtraction:
    def __init__(self):
        # assume we are only accepting "digitally-born" documents and no scanned pdfs, therefore no OCR
        do_ocr = False
        pipeline_options = PdfPipelineOptions(do_table_structure=True, do_ocr=do_ocr)
        pipeline_options.table_structure_options.mode = TableFormerMode.FAST  # TableFormerMode.ACCURATE

        self.doc_converter = DocumentConverter(
            allowed_formats=[
                InputFormat.PDF,
                InputFormat.DOCX,
                InputFormat.MD,
            ],
            format_options={
                InputFormat.PDF: PdfFormatOption(
                    pipeline_cls=StandardPdfPipeline,
                    backend=DoclingParseV2DocumentBackend,
                    pipeline_options=pipeline_options,
                ),
                InputFormat.DOCX: WordFormatOption(pipeline_cls=SimplePipeline),
            },
        )

    async def convert_file_to_markdown(self, file: UploadFile) -> str:
        """Convert uploaded file to markdown content to be consumed by LLM as input later."""
        file_ext = file.filename.lower().split(".")[-1]

        if file_ext == "txt":
            content = await file.read()
            return content.decode("utf-8")

        if file_ext == TyceFile.Document or file_ext == TyceFile.DocumentTemplate:
            tiptap_json = json.load(file.file)
            document = Document.model_validate(tiptap_json)
            return document.get_markdown()

        if file_ext not in ["pdf", "docx", "md"]:
            raise HTTPException(status_code=400, detail=f"Unsupported file format: {file_ext}")

        with NamedTemporaryFile(suffix=f".{file_ext}", delete=False) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file.flush()

            try:
                conv_results = self.doc_converter.convert(Path(temp_file.name))
                if not conv_results:
                    raise HTTPException(status_code=500, detail="Failed to convert document")
                logger.warning(conv_results)
                markdown_content = conv_results.document.export_to_markdown()
                return markdown_content
            finally:
                os.unlink(temp_file.name)
