from pgvector.sqlalchemy import Vector
from sqlalchemy import Computed, Identity, Text
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from db.models.common import Base

class KnowledgeBaseDocument(Base):
    # This class should reflect the schema of the table in the database defined in SQL!

    __tablename__ = "knowledge_base_documents"

    file_path: Mapped[str] = mapped_column(Text, primary_key=True)
    id: Mapped[int] = mapped_column(Identity(always=True), nullable=False)
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    fts: Mapped[str] = mapped_column(TSVECTOR, Computed("to_tsvector('english', content)"))
    embedding: Mapped[list[float]] = mapped_column(Vector(3072), nullable=False)
