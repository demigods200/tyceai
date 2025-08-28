from pydantic import BaseModel


class ImportedFile(BaseModel):
    file_id: str
    path: str
    mime_type: str
