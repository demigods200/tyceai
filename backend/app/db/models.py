import enum
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import ARRAY, JSON, DateTime, Enum, ForeignKey, Identity, Index, String, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import DeclarativeBase, Mapped, column_property, mapped_column, relationship

from app.utils.constants import EMBEDDING_DIMENSION


class Base(DeclarativeBase):
    created_at: Mapped[datetime] = mapped_column(default=func.now())
    updated_at: Mapped[datetime] = mapped_column(default=func.now(), onupdate=func.now())


class User(Base):
    __tablename__: str = "user"

    # `id` column matches Supabase Auth user.id
    id: Mapped[UUID] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(nullable=False)
    name: Mapped[str] = mapped_column(nullable=True)
    stripe_customer_id: Mapped[str] = mapped_column(nullable=True)
    promo_code: Mapped[str | None] = mapped_column(nullable=True)


class FileImportProgress(Base):
    __tablename__: str = "file_import_progress"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    file_id: Mapped[str] = mapped_column(nullable=False)
    file_name: Mapped[str] = mapped_column(nullable=False)
    file_path: Mapped[str] = mapped_column(nullable=False)
    mime_type: Mapped[str] = mapped_column(nullable=False)
    failed_files: Mapped[dict[str, str]] = mapped_column(JSONB, default={}, nullable=False)
    imported_files: Mapped[list[str]] = mapped_column(JSONB, default=[], nullable=False)
    total_files: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=[], nullable=False)
    status: Mapped[Literal["pending", "in-progress", "canceled"]] = mapped_column(default="pending", nullable=False)
    user_id: Mapped[UUID] = mapped_column(nullable=True)


class GoogleDriveCreds(Base):
    __tablename__: str = "google_drive_creds"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True, nullable=False)
    user_id: Mapped[UUID] = mapped_column(nullable=True)
    access_token: Mapped[str] = mapped_column(nullable=False)
    refresh_token: Mapped[str] = mapped_column(nullable=False)


class KnowledgeBaseDocument(Base):
    # DEPRECATED TABLE
    __tablename__: str = "knowledge_base_documents"

    # TODO: add user_id
    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    file_path: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    file_name: Mapped[str] = mapped_column(Text, nullable=False)
    # TODO: check if we need to chunk the TSVECTORs for long documents, for now keep 1 tsvector for whole document
    fts: Mapped[str] = mapped_column(TSVECTOR, nullable=False)  # tsvector is pre-computed in app layer
    last_opened_at: Mapped[datetime | None] = mapped_column(nullable=True)

    __table_args__ = (Index("knowledge_base_documents_fts_idx", "fts", postgresql_using="gin"),)


class EmbeddingChunk(Base):
    # DEPRECATED TABLE
    __tablename__: str = "embedding_chunk"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    knowledge_base_document_id: Mapped[int] = mapped_column(
        ForeignKey("knowledge_base_documents.id", ondelete="CASCADE"), nullable=False
    )
    # NOTE: pdf files are processed as images, so we are not saving text `content` of each page
    content: Mapped[str] = mapped_column(Text, nullable=True)
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIMENSION), nullable=False)
    chunk_index: Mapped[int] = mapped_column(nullable=False)

    __table_args__ = (Index("document_chunk_idx", "knowledge_base_document_id", "chunk_index", unique=True),)


class IngestionStatus(enum.Enum):
    pending = "pending"
    ingesting = "ingesting"
    failed = "failed"
    success = "success"


class DriveType(enum.Enum):
    personal = "personal"
    shared = "shared"


class Organization(Base):
    """
    Represents a company/organization for shared drives.
    Auto-created on first shared drive upload from a domain.
    Access is implicit: any user with matching email domain can access.
    """

    __tablename__ = "organization"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())

    # Organization details
    name: Mapped[str] = mapped_column(Text, nullable=False)
    domain: Mapped[str] = mapped_column(Text, nullable=False, unique=True, index=True)

    # Audit
    created_by_user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id"), nullable=False)

    # Relationships
    created_by: Mapped["User"] = relationship("User", foreign_keys=[created_by_user_id])

    __table_args__ = (Index("ix_organization_domain_lower", func.lower(text("domain")), unique=True),)


class KnowledgeBaseDocumentNew(Base):
    """
    Metadata table that represents both files and folders in the knowledge base.
    """

    __tablename__: str = "knowledge_base_document_new"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False, index=True)

    # Virtual path is a path as seen by the user in the application
    # (e.g., "/reports/q1/final.docx" for a file or "/reports/q1/" for a folder as folders should end with "/")
    # note, duplicates are allowed for virtual_path, but not for s3_key
    virtual_path: Mapped[str] = mapped_column(Text, nullable=False)
    # Actual S3 key where file is stored (S3Folder.DOCUMENTS/<id>.<extension>), folders are not stored in S3 so folders are null
    # TODO: make s3_key computed column from id and virtual_path?
    s3_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    # SQL computed column - computed by database
    is_folder: Mapped[bool] = column_property(func.right(virtual_path, 1) == "/")
    # ingestion status is null for folders
    ingestion_status: Mapped[IngestionStatus] = mapped_column(
        Enum(IngestionStatus), nullable=True, default=IngestionStatus.pending
    )
    # When file was last opened (None for folders or never opened files)
    last_opened_at: Mapped[datetime | None] = mapped_column(nullable=True)
    # Document summary, used for contextualizing chunks (null for folders and when not ingested)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Original file for docx files and PDF files
    original_file_key: Mapped[str | None] = mapped_column(Text, default=None, nullable=True)
    # Long Document: should not be attached directly to context
    is_long_document: Mapped[bool] = mapped_column(
        nullable=False,
        default=False,
        server_default="false",
    )
    # File size in bytes (null for folders or files that don't have a size for some reason)
    file_size: Mapped[int | None] = mapped_column(nullable=True, default=None)
    # Drive type and organization for shared access
    drive_type: Mapped[DriveType] = mapped_column(
        Enum(DriveType),
        nullable=False,
        default=DriveType.personal,
        index=True,
    )
    organization_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("organization.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    user: Mapped[User] = relationship("User")
    organization: Mapped["Organization | None"] = relationship("Organization")
    chunks: Mapped[list["Chunk"]] = relationship("Chunk", back_populates="document", cascade="delete")

    __table_args__ = (
        # Index for efficient folder listing queries
        Index("kb_doc_user_folder_query_idx", "user_id", "virtual_path"),
        # Index for prefix search
        Index(
            "kb_doc_path_prefix_idx",
            "virtual_path",
            postgresql_ops={"virtual_path": "text_pattern_ops"},
        ),
        # Composite indexes for drive type queries
        Index("kb_doc_user_drive_idx", "user_id", "drive_type"),
        Index("kb_doc_org_drive_idx", "organization_id", "drive_type"),
    )


class Chunk(Base):
    """Chunk which is a part of the document, it's used for hybrid search. This table is populated by the background ingestion job."""

    __tablename__: str = "chunk"

    id: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    knowledge_base_document_id: Mapped[UUID] = mapped_column(
        ForeignKey("knowledge_base_document_new.id", ondelete="CASCADE")
    )
    # NOTE: pdf files are processed as images, so we are not saving text `content` of each page but fts is computed
    content: Mapped[str] = mapped_column(Text, nullable=True)
    # save html_content only for .tc documents, null for others
    html_content: Mapped[str] = mapped_column(Text, nullable=True)
    fts: Mapped[str | None] = mapped_column(TSVECTOR, nullable=True)  # tsvector is pre-computed in app layer
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIMENSION), nullable=False)

    # only available for PDFs
    visual_embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBEDDING_DIMENSION), nullable=True)
    chunk_index: Mapped[int] = mapped_column(nullable=False)
    # indicates if a chunk is visually complex and cannot be completely understood by its textual representation
    is_visual_chunk: Mapped[bool] = mapped_column(nullable=False, default=False, server_default="false")

    document: Mapped[KnowledgeBaseDocumentNew] = relationship("KnowledgeBaseDocumentNew", back_populates="chunks")

    __table_args__ = (
        Index("document_chunk_index", "knowledge_base_document_id", "chunk_index", unique=True),
        Index("document_chunk_fts_idx", "fts", postgresql_using="gin"),
    )


class Chat(Base):
    __tablename__: str = "chat"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    name: Mapped[str] = mapped_column(default="")
    messages: Mapped[list["Message"]] = relationship(
        "Message", back_populates="chat", cascade="all, delete", order_by=lambda: (Message.created_at, Message.id)
    )
    user_id: Mapped[UUID] = mapped_column(nullable=False)


class ChatMessage(Base):
    """This table handles 3 types of messages: user, assistant, tool."""

    __tablename__: str = "chat_message"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    role: Mapped[Literal["user", "assistant", "tool"]] = mapped_column(nullable=False)
    content: Mapped[str] = mapped_column(nullable=True)  # can be null for role="assistant" messages
    chat_id: Mapped[str] = mapped_column(ForeignKey("chat.id"))
    # chat: Mapped[Chat] = relationship("Chat", back_populates="messages")

    # for role="user" message, our custom added fields, i.e. not native to OpenAI API
    attachments: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=True)
    # Stores processed outputs linked to the original S3 key
    # Example: {"user-id/chat/original/file.docx": ["user-id/chat/processed/abc123-abc123.md"],
    #           "user-id/chat/original/file.pdf": ["user-id/chat/processed/qwe123-qwe123.jpg", ...]}
    attachments_processed: Mapped[dict[str, list[str]] | None] = mapped_column(JSONB, nullable=True)
    document_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("knowledge_base_document_new.id", ondelete="SET NULL"), nullable=True
    )
    document: Mapped[KnowledgeBaseDocumentNew | None] = relationship(
        "KnowledgeBaseDocumentNew"
    )  # set up relationship to access document's virtual_path
    document_context: Mapped[str | None] = mapped_column(nullable=True)
    inline_context: Mapped[str | None] = mapped_column(nullable=True)  # HTML snippet from editor
    # TODO: add tool_choice column

    # for role="assistant" message
    tool_calls: Mapped[list[dict]] = mapped_column(JSON, nullable=True)

    # for role="tool" message
    tool_call_id: Mapped[str] = mapped_column(nullable=True)  # ID matching assistant tool_call


class Message(Base):
    __tablename__: str = "message"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    kind: Mapped[Literal["request", "response"]] = mapped_column(String)
    model_name: Mapped[str | None] = mapped_column(default=None, nullable=True)
    parts: Mapped[list[dict[str, Any]]] = mapped_column(JSON)
    """ [Pydantic Reference](https://ai.pydantic.dev/api/messages/) """

    # for kind="request" message, our custom added fields, i.e. not native to OpenAI API. null for kind="response"
    attachments: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=True)
    # Stores processed outputs linked to the original S3 key
    # Example: {"user-id/chat/original/file.docx": ["user-id/chat/processed/abc123-abc123.md"],
    #           "user-id/chat/original/file.pdf": ["user-id/chat/processed/qwe123-qwe123.jpg", ...]}
    attachments_processed: Mapped[dict[str, list[str]] | None] = mapped_column(JSONB, nullable=True)
    document_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("knowledge_base_document_new.id", ondelete="SET NULL"), nullable=True
    )
    document: Mapped[KnowledgeBaseDocumentNew | None] = relationship(
        "KnowledgeBaseDocumentNew"
    )  # set up relationship to access document's virtual_path
    document_context: Mapped[str | None] = mapped_column(nullable=True)
    inline_context: Mapped[str | None] = mapped_column(nullable=True)  # HTML snippet from editor
    toolset_choice: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=True)
    search_filters: Mapped[list[str]] = mapped_column(ARRAY(String), server_default="{}", nullable=True)

    chat_id: Mapped[UUID] = mapped_column(ForeignKey("chat.id", ondelete="CASCADE"))
    chat: Mapped[Chat] = relationship("Chat", back_populates="messages")


class CreditType(enum.Enum):
    chat = "chat"
    knowledge_base = "knowledge_base"


class GrantType(enum.Enum):
    free = "free"
    paid = "paid"


class CreditGranted(Base):
    __tablename__ = "credit_granted"
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    user_id: Mapped[UUID] = mapped_column(nullable=False)
    amount: Mapped[int] = mapped_column(nullable=False)
    grant_type: Mapped[GrantType] = mapped_column(Enum(GrantType), nullable=False)
    credit_type: Mapped[CreditType] = mapped_column(Enum(CreditType), nullable=False)
    period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    period_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CreditStatus(enum.Enum):
    pending = "pending"
    completed = "completed"
    error = "error"


class CreditUsed(Base):
    """Row in the table corresponds to a single /chat/{chat_id}/send backend request.
    Number of Credits is used in our product pricing (e.g. user pays X for Y Credits) and analytics."""

    __tablename__ = "credit_used"
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    user_id: Mapped[UUID] = mapped_column(nullable=False)
    chat_id: Mapped[UUID] = mapped_column(ForeignKey("chat.id"), nullable=False)
    status: Mapped[CreditStatus] = mapped_column(Enum(CreditStatus), nullable=False, default=CreditStatus.pending)
    error_message: Mapped[str | None] = mapped_column(String, nullable=True)
    credit_type: Mapped[CreditType] = mapped_column(Enum(CreditType), nullable=False)


class UsagePurpose(enum.Enum):
    assistant = "assistant"
    title = "title"


class TokenUsage(Base):
    """Row in the table corresponds to a single Completion API request.
    Number of TokenUsages is used in our cost calculations and product analytics."""

    __tablename__ = "token_usage"
    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    credit_used_id: Mapped[UUID] = mapped_column(ForeignKey("credit_used.id"), nullable=False, index=True)
    user_id: Mapped[UUID] = mapped_column(nullable=False, index=True)
    purpose: Mapped[UsagePurpose] = mapped_column(Enum(UsagePurpose), nullable=False)
    completion_api_id: Mapped[str | None] = mapped_column(String, nullable=True)
    prompt_tokens: Mapped[int] = mapped_column(nullable=False)
    completion_tokens: Mapped[int] = mapped_column(nullable=False)
    total_tokens: Mapped[int] = mapped_column(nullable=False)
    cached_tokens: Mapped[int] = mapped_column(nullable=False)


class Prompt(Base):
    __tablename__ = "prompt"

    id: Mapped[UUID] = mapped_column(primary_key=True, server_default=func.gen_random_uuid())
    user_id: Mapped[UUID] = mapped_column(ForeignKey("user.id", ondelete="CASCADE"), nullable=False)

    type: Mapped[Literal["style", "action"]] = mapped_column(Text, server_default="action", nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # Document for style prompt
    style_prompt_document: Mapped[str | None] = mapped_column(Text, nullable=True)
    # What was extracted from file
    style_prompt_type: Mapped[list[str] | None] = mapped_column(ARRAY(Text), nullable=True)

    # True = auto-applied to every user message; False = manually inserted snippet
    is_context: Mapped[bool] = mapped_column(nullable=False, default=False)
    __table_args__ = (Index("ix_prompt_user", "user_id"),)
