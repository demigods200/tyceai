from pydantic import BaseModel


class ImportedFile(BaseModel):
    file_name: str
    file_id: str
    file_path: str
    mime_type: str
