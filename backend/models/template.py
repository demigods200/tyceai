from pydantic import BaseModel, Field


class GenerateDocumentRequest(BaseModel):
    template_content: str = Field(..., description="HTML content with template placeholders")
    context: str = Field(..., description="Context text used for generating content")
