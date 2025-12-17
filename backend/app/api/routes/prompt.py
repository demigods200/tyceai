import logging
from datetime import datetime
from textwrap import dedent
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Form, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from pydantic_ai import ModelRequest, PartDeltaEvent, SystemPromptPart, TextPartDelta
from pydantic_ai.direct import model_request_stream
from pydantic_ai.messages import UserPromptPart
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.sql.expression import UnaryExpression

from app.db.models import Prompt
from app.db.session import DatabaseSession
from app.models.prompt import CreatePromptRequest, ListPromptsResponse, PromptResponse, UpdatePromptRequest
from app.services.file_extraction_service import FileExtraction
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
        file_ref=prompt.file_ref,
        user_id=str(prompt.user_id),
        created_at=prompt.created_at.isoformat(),
        updated_at=prompt.updated_at.isoformat(),
    )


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
        file_ref = None
        if request.file:
            file_ref = f"style-guide-ref/{current_user.id}/{request.file.filename}"
            _ = bucket.put_object(
                Key=file_ref,
                Body=await request.file.read(),
                ContentType=request.file.content_type or "binary/octet-stream",
            )
        prompt = Prompt(
            user_id=current_user.id,
            type=request.type,
            title=request.title,
            content=request.content,
            file_ref=file_ref,
            is_context=request.is_context,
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
async def extract_prompt(file: UploadFile, prompt_type: Literal["format", "structure", "writing_style"], _: DBUser):
    extraction_service = FileExtraction()
    file_content = await extraction_service.extract_html(file)

    # change system prompt based on type
    system_prompt = dedent(
        """
    ## Role:
        You are an expert prompter. You job is to look at given content / document and create a prompt that will yield similar formatting as the given document.
    ## Rules:
        - Organize the prompt in a readable markdown.
        - Make sure the prompt is readable and understandable by LLM and Human.
        - DO NOT use fences (```). Just output markdown itself.
        - DO NOT output any filler text. Only the prompt.
    """
    ).strip()

    request = ModelRequest(
        parts=[
            SystemPromptPart(system_prompt),
            UserPromptPart(file_content),
        ]
    )

    async def content():
        async with model_request_stream("openai:gpt-4.1-mini", [request]) as stream:
            async for chunk in stream:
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

        if request.file and request.file.size:
            logger.warning(request.file)
            file_ref = f"style-guide-ref/{current_user.id}/{request.file.filename}"
            if file_ref != prompt.file_ref:
                _ = bucket.put_object(
                    Key=file_ref,
                    Body=await request.file.read(),
                    ContentType=request.file.content_type or "binary/octet-stream",
                )
                prompt.file_ref = file_ref

        if request.title is not None:
            prompt.title = request.title
        if request.content is not None:
            prompt.content = request.content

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
