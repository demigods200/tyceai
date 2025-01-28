from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class KnowledgeBaseDocument(Base):
    # This class should reflect the schema of the table in the database defined in SQL!

    __tablename__ = "knowledge_base_documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    file_name: Mapped[str] = mapped_column(nullable=False)
    title: Mapped[str] = mapped_column(nullable=False)
    client_name: Mapped[str] = mapped_column(nullable=False)
    project_name: Mapped[str] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)
    content: Mapped[str] = mapped_column(nullable=False)
    fts: Mapped[str] = mapped_column(TSVECTOR, server_default=text("to_tsvector('english', content)"))
    embedding: Mapped[list[float]] = mapped_column(Vector(3072), nullable=False)
