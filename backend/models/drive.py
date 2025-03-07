from pydantic import BaseModel


class ImportedFile(BaseModel):
    file_id: str
    path: str
    is_folder: bool
    export: bool
