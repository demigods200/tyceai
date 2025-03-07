from sqlalchemy import Identity
from sqlalchemy.orm import Mapped, mapped_column
from db.models.common import Base


class FileImportProgress(Base):
    __tablename__ = "file_import_progress"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    file_id: Mapped[str] = mapped_column(nullable=False)
    file_name: Mapped[str] = mapped_column(nullable=False)
    failed_files: Mapped[int] = mapped_column(default=0, nullable=False)
    imported_files: Mapped[int] = mapped_column(default=0, nullable=False)
    total_files: Mapped[int] = mapped_column(default=1, nullable=False)
    status: Mapped[str] = mapped_column(nullable=False, default="PENDING")
