from datetime import datetime
from typing import Literal
from uuid import UUID
from sqlalchemy import ARRAY, ForeignKey, Identity, Index, String, Text, Computed, func
from sqlalchemy.dialects.postgresql import TSVECTOR
from pgvector.sqlalchemy import Vector
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

class Base(DeclarativeBase):
    created_at: Mapped[datetime] = mapped_column(default=func.now())
    updated_at: Mapped[datetime] = mapped_column(default=func.now(), onupdate=func.now())

    def todict(self):
        obj = self.__dict__
        obj.pop("_sa_instance_state")
        return obj


class FileImportProgress(Base):
    __tablename__: str = "file_import_progress"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    file_id: Mapped[str] = mapped_column(nullable=False)
    file_name: Mapped[str] = mapped_column(nullable=False)
    failed_files: Mapped[int] = mapped_column(default=0, nullable=False)
    imported_files: Mapped[int] = mapped_column(default=0, nullable=False)
    total_files: Mapped[int] = mapped_column(default=1, nullable=False)
    user_id: Mapped[str] = mapped_column(nullable=True)


class GoogleDriveCreds(Base):
    __tablename__: str = "google_drive_creds"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    user_id: Mapped[str] = mapped_column(nullable=True)
    access_token: Mapped[str] = mapped_column(nullable=False)
    refresh_token: Mapped[str] = mapped_column(nullable=False)


class KnowledgeBaseDocument(Base):
    __tablename__: str = "knowledge_base_documents"

    file_path: Mapped[str] = mapped_column(Text, primary_key=True)
    id: Mapped[int] = mapped_column(Identity(always=True), nullable=False)
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    fts: Mapped[str] = mapped_column(TSVECTOR, Computed("to_tsvector('english', content)"))
    embedding: Mapped[list[float]] = mapped_column(Vector(3072), nullable=False)

    __table_args__ = (Index("knowledge_base_documents_fts_idx", "fts", postgresql_using = 'gin'),)


class Chat(Base):
    __tablename__: str = "chat"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    name: Mapped[str] = mapped_column(default="")
    messages: Mapped[list["ChatMessage"]] = relationship()
    user_id: Mapped[str] = mapped_column()


class ChatMessage(Base):
    __tablename__: str = "chat_message"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    role: Mapped[Literal["user", "assistant"]] = mapped_column()
    content: Mapped[str] = mapped_column()
    attachments: Mapped[list[str]] = mapped_column(ARRAY(String), default=[])
    chat_id: Mapped[str] = mapped_column(ForeignKey("chat.id"))
