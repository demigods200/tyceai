from pydantic import BaseModel, Field


class ImportedFile(BaseModel):
    file_id: str
    path: str
    mime_type: str
