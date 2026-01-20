import logging
from datetime import datetime
from io import BytesIO
from textwrap import dedent
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic_ai import BinaryContent, ModelRequest, PartDeltaEvent, SystemPromptPart, TextPartDelta
from pydantic_ai.direct import model_request_stream
from pydantic_ai.messages import UserPromptPart
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.sql.expression import UnaryExpression

from app.db.models import Prompt
from app.db.session import DatabaseSession
from app.models.prompt import CreatePromptRequest, ListPromptsResponse, PromptResponse, UpdatePromptRequest
from app.services.file_extraction_service import FileExtraction
from app.utils.documents import is_pdf_likely_too_slow
from app.utils.s3 import bucket
from app.utils.streaming import sse_event
from app.utils.users import DBUser

router = APIRouter(prefix="/prompt", tags=["prompts"])

logger = logging.getLogger(__name__)


def _to_response(prompt: Prompt) -> PromptResponse:
    """Convert a Prompt model to a PromptResponse."""
    return PromptResponse(
        id=str(prompt.id),
        type=prompt.type,
        title=prompt.title,
        content=prompt.content,
        is_context=prompt.is_context,
        style_prompt_document=prompt.style_prompt_document,
        user_id=str(prompt.user_id),
        style_prompt_type=prompt.style_prompt_type,
        created_at=prompt.created_at.isoformat(),
        updated_at=prompt.updated_at.isoformat(),
    )


def get_system_prompt(prompt_type: list[str]) -> str:
    # prompt_type could be "Formatting", "Writing Style"

    base_role = "You are an expert document analyst and prompt engineer. Your job is to only output prompts nothing else. You NEVER repeat information. DO NOT repeat parts within the same prompt."
    analysis_section = "## Analysis Guidelines:\n"

    output_requirements = dedent(
        """
## Examples:
Example for formatting:

Formatting Instructions:
- Formatting Type
    - Formatting Details

Example for writing style:

Writing Style:
- Writing style instructions
"""
    ).strip()

    if "Formatting" in prompt_type:
        analysis_section += dedent(
            """
- Create a reusable prompt that captures its formatting characteristics using following guidelines:
    - Identify font choices and sizes (headings vs body text)
    - Note text styling patterns (bold, italic, underline usage)
    - Capture spacing patterns (line spacing, paragraph spacing, margins, indentation)
    - Document alignment preferences (left, center, right, justified) for different content types
    - Identify list styles (bullet types, numbering formats, nested list indentation)
    - Note color usage for text, headings, and emphasis
    - Observe any special formatting for quotes, callouts, or highlighted sections
    - Identify the length of document (in pages/words) and each section (in number of words). So the output could be the same length.
"""
        ).lstrip()

    if "Writing Style" in prompt_type:
        analysis_section += dedent(
            """
- Create a concise, reusable prompt that captures its writing style using following guidelines:
    - Analyze the overall tone (formal, casual, technical, persuasive, authoritative, friendly, etc.)
    - Note sentence structure patterns (average length, complexity, use of compound/complex sentences)
    - Capture vocabulary level and choices (technical jargon, plain language, industry terms, accessibility)
    - Observe voice and perspective (first-person, third-person, active vs passive voice)
    - Highlight any distinctive rhetorical devices (metaphors, analogies, questions, repetition)
    - Note the pacing and rhythm (short punchy sentences vs flowing prose)
    - Identify audience awareness (how technical or accessible is the language?)
"""
        ).lstrip()

    system_prompt = f"""# Role: {base_role}

{analysis_section}

{output_requirements}"""

    return system_prompt


@router.get("", response_model=ListPromptsResponse)
async def list_prompts(
    current_user: DBUser,
    session: DatabaseSession,
    is_context: Annotated[bool | None, Query(description="Filter by global status")] = None,
    q: Annotated[str | None, Query(description="Search query for title/content")] = None,
    limit: Annotated[int, Query(ge=1, le=500, description="Maximum number of prompts to return")] = 50,
    offset: Annotated[int | None, Query(description="Offset for pagination")] = None,
    sort: Annotated[str, Query(description="Sort by updated or title")] = "updated",
    order: Annotated[str, Query(description="Sort order")] = "desc",
):
    """List prompts for the current user with optional filtering, search, and pagination."""
    try:
        query_stmt = select(Prompt).where(Prompt.user_id == current_user.id)

        if is_context is not None:
            query_stmt = query_stmt.where(Prompt.is_context == is_context)

        if q:
            search_term = f"%{q}%"
            query_stmt = query_stmt.where(
                or_(
                    func.lower(Prompt.title).like(func.lower(search_term)),
                    func.lower(Prompt.content).like(func.lower(search_term)),
                )
            )

        if offset is not None:
            query_stmt = query_stmt.offset(offset)

        order_cols: list[UnaryExpression[str] | UnaryExpression[datetime] | UnaryExpression[bool]] = [
            Prompt.is_context.desc()
        ]
        if sort == "title":
            if order == "asc":
                order_cols.append(Prompt.title.asc())
            else:
                order_cols.append(Prompt.title.desc())
        else:
            if order == "asc":
                order_cols.append(Prompt.updated_at.asc())
            else:
                order_cols.append(Prompt.updated_at.desc())

        query_stmt = query_stmt.order_by(*order_cols)

        query_stmt = query_stmt.limit(limit + 1)

        result = await session.execute(query_stmt)
        prompts = result.scalars().all()

        has_more = len(prompts) > limit
        prompts = prompts[:limit]

        return ListPromptsResponse(
            prompts=[_to_response(p) for p in prompts],
            next_cursor=((offset or 0) + limit) if has_more else None,
        )

    except SQLAlchemyError as e:
        logger.error(f"Database error listing prompts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list prompts")


@router.post("", response_model=PromptResponse, status_code=status.HTTP_201_CREATED)
async def create_prompt(
    request: Annotated[CreatePromptRequest, Form()],
    current_user: DBUser,
    session: DatabaseSession,
):
    """Create a new prompt for the current user."""
    try:
        style_prompt_document = None
        if isinstance(request.file, str):
            # Handle knowledge base file - copy to style guide document with custom filename
            original_key = request.file
            filename = request.filename or original_key.split("/")[-1]
            style_prompt_document = f"style-prompt-document/{current_user.id}/{filename}"

            new_obj = bucket.Object(style_prompt_document)
            new_obj.copy_from(CopySource=f"{bucket.name}/{original_key}")
            logger.info(f"Copied KB file from {original_key} to {style_prompt_document}")
        elif request.file:
            style_prompt_document = f"style-prompt-document/{current_user.id}/{request.file.filename}"
            _ = bucket.put_object(
                Key=style_prompt_document,
                Body=await request.file.read(),
                ContentType=request.file.content_type or "binary/octet-stream",
            )
        prompt = Prompt(
            user_id=current_user.id,
            type=request.type,
            title=request.title,
            content=request.content,
            style_prompt_document=style_prompt_document,
            is_context=request.is_context,
            style_prompt_type=request.style_prompt_type,
        )

        session.add(prompt)
        await session.flush()
        await session.refresh(prompt)
        await session.commit()

        return _to_response(prompt)

    except SQLAlchemyError as e:
        await session.rollback()
        logger.error(f"Database error creating prompt: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to create prompt")


@router.post("/extract")
async def extract_prompt(request: Request, file: UploadFile | str, prompt_type: str, _: DBUser):
    extraction_service = FileExtraction()
    if isinstance(file, str):
        file_obj = bucket.Object(file)
        file_details = file_obj.get()
        file_content = file_details.get("Body").read()
        if file.endswith(".pdf") and is_pdf_likely_too_slow(file_content):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File is too large in size or has too many pages to process. Please try with different file.",
            )
        file = UploadFile(filename=file.split("/")[-1], file=BytesIO(file_content))

    if file.filename and file.filename.endswith(".pdf"):
        file_content = [BinaryContent(await file.read(), media_type="application/pdf")]
    else:
        file_content = await extraction_service.extract_html(file)

    system_prompt = get_system_prompt(prompt_type.split(","))

    messages = [
        ModelRequest(
            parts=[
                SystemPromptPart(system_prompt),
                UserPromptPart(file_content),
            ]
        )
    ]

    async def content():
        async with model_request_stream("openai:gpt-4.1-mini", messages) as stream:
            async for chunk in stream:
                if await request.is_disconnected():
                    yield sse_event(event="close")
                    return
                if not isinstance(chunk, PartDeltaEvent):
                    continue
                if not isinstance(chunk.delta, TextPartDelta):
                    continue
                yield sse_event(event="delta", data={"delta": chunk.delta.content_delta})
            yield sse_event(event="close")

    return StreamingResponse(content(), media_type="text/event-stream")


@router.get("/{prompt_id}", response_model=PromptResponse)
async def get_prompt(
    prompt_id: UUID,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Get a specific prompt by ID."""
    try:
        query_stmt = select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)

        result = await session.execute(query_stmt)
        prompt = result.scalar_one_or_none()

        if not prompt:
            raise HTTPException(status_code=404, detail="Prompt not found")

        return _to_response(prompt)

    except HTTPException:
        raise
    except SQLAlchemyError as e:
        logger.error(f"Database error getting prompt: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to get prompt")


@router.patch("/{prompt_id}", response_model=PromptResponse)
async def update_prompt(
    prompt_id: str,
    request: Annotated[UpdatePromptRequest, Form()],
    current_user: DBUser,
    session: DatabaseSession,
):
    """Update a prompt. Only provided fields will be updated."""
    try:
        query_stmt = select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)

        result = await session.execute(query_stmt)
        prompt = result.scalar_one_or_none()

        if not prompt:
            raise HTTPException(status_code=404, detail="Prompt not found")

        if request.file:
            if isinstance(request.file, str):
                # Handle knowledge base file - copy to style-prompt-document with custom filename
                original_key = request.file
                filename = request.filename or original_key.split("/")[-1]
                style_prompt_document = f"style-prompt-document/{current_user.id}/{filename}"
                if style_prompt_document != prompt.style_prompt_document:
                    new_obj = bucket.Object(style_prompt_document)
                    new_obj.copy_from(CopySource=f"{bucket.name}/{original_key}")
                    logger.info(f"Copied KB file from {original_key} to {style_prompt_document}")
                    prompt.style_prompt_document = style_prompt_document
            elif request.file.size:
                style_prompt_document = f"style-prompt-document/{current_user.id}/{request.file.filename}"
                if style_prompt_document != prompt.style_prompt_document:
                    _ = bucket.put_object(
                        Key=style_prompt_document,
                        Body=await request.file.read(),
                        ContentType=request.file.content_type or "binary/octet-stream",
                    )
                    prompt.style_prompt_document = style_prompt_document

        if request.title is not None:
            prompt.title = request.title
        if request.content is not None:
            prompt.content = request.content
        if request.style_prompt_type is not None:
            prompt.style_prompt_type = request.style_prompt_type

        prompt.is_context = bool(request.is_context)

        await session.commit()
        await session.refresh(prompt)

        return _to_response(prompt)

    except HTTPException:
        raise
    except SQLAlchemyError as e:
        await session.rollback()
        logger.error(f"Database error updating prompt: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to update prompt")


@router.delete("/{prompt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_prompt(
    prompt_id: str,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Delete a prompt by ID."""
    try:
        query_stmt = select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)

        result = await session.execute(query_stmt)
        prompt = result.scalar_one_or_none()

        if not prompt:
            raise HTTPException(status_code=404, detail="Prompt not found")

        delete_stmt = delete(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)
        await session.execute(delete_stmt)
        await session.commit()

        return Response(status_code=status.HTTP_204_NO_CONTENT)

    except HTTPException:
        raise
    except SQLAlchemyError as e:
        await session.rollback()
        logger.error(f"Database error deleting prompt: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to delete prompt")
