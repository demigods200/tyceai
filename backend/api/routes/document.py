import pprint as pp
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from models.document import GenerateDocumentRequest, GenerateDocumentResponse
from services.document_service import DocumentService

router = APIRouter(prefix="/document", tags=["document"])


@router.post("/generate")
async def generate_document(request: GenerateDocumentRequest) -> GenerateDocumentResponse:
    print("request: ", request)
    document_service = DocumentService()

    try:
        # 1. Fetch template and extract prompt fields
        template_html = await document_service.get_template_content(request.template_url)
        prompt_fields = document_service.extract_prompt_fields(template_html)
        pp.pprint(prompt_fields)

        # 2. Generate content for each field
        filled_sections = await document_service.generate_sections(
            prompt_fields=prompt_fields, messages=request.messages
        )
        pp.pprint(filled_sections)

        # 3. Fill template with generated content
        document_html = document_service.fill_template(template_html=template_html, sections=filled_sections)
        pp.pprint(document_html)

        # 4. Upload document to S3
        template_name = request.template_url.split("/")[-1].split(".")[0]
        document_id = datetime.now(timezone.utc).strftime("%Y-%m-%d:%H-%M-%S")
        document_url = f"documents/{template_name}_{document_id}.html"
        await document_service.save_document(document_url, document_html)

        return GenerateDocumentResponse(
            generated_at=datetime.now(timezone.utc),
            document_url=document_url,
            template_url=request.template_url,
        )

    except Exception as e:
        print(f"Error generating document: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to generate document")
