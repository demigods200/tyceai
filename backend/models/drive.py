from pydantic import BaseModel, Field


class ImportedFile(BaseModel):
    file_id: str
    path: str
    is_folder: bool
    export: bool
    mime_type: str | None = Field(default=None)
