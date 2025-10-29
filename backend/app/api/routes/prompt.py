import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import SQLAlchemyError

from app.db.models import Prompt
from app.db.session import DatabaseSession
from app.models.prompt import CreatePromptRequest, ListPromptsResponse, PromptResponse, UpdatePromptRequest
from app.utils.users import DBUser

router = APIRouter(prefix="/prompts", tags=["prompts"])

logger = logging.getLogger(__name__)


def _to_response(prompt: Prompt) -> PromptResponse:
    """Convert a Prompt model to a PromptResponse."""
    return PromptResponse(
        id=prompt.id,
        title=prompt.title,
        content=prompt.content,
        is_global=prompt.is_global,
        user_id=str(prompt.user_id),
        created_at=prompt.created_at.isoformat(),
        updated_at=prompt.updated_at.isoformat(),
    )


@router.get("", response_model=ListPromptsResponse)
async def list_prompts(
    current_user: DBUser,
    session: DatabaseSession,
    is_global: Annotated[bool | None, Query(description="Filter by global status")] = None,
    q: Annotated[str | None, Query(description="Search query for title/content")] = None,
    limit: Annotated[int, Query(ge=1, le=500, description="Maximum number of prompts to return")] = 50,
    cursor: Annotated[int | None, Query(description="Cursor for pagination")] = None,
    sort: Annotated[str, Query(description="Sort by updated or alpha")] = "updated",
    order: Annotated[str, Query(description="Sort order")] = "desc",
):
    """List prompts for the current user with optional filtering, search, and pagination."""
    try:
        query_stmt = select(Prompt).where(Prompt.user_id == current_user.id)

        # Filter by is_global if specified
        if is_global is not None:
            query_stmt = query_stmt.where(Prompt.is_global == is_global)

        # Search by title or content
        if q:
            search_term = f"%{q}%"
            query_stmt = query_stmt.where(
                or_(
                    func.lower(Prompt.title).like(func.lower(search_term)),
                    func.lower(Prompt.content).like(func.lower(search_term)),
                )
            )

        # Cursor-based pagination
        if cursor is not None:
            query_stmt = query_stmt.where(Prompt.id < cursor)

        # Sorting
        if sort == "alpha":
            if order == "asc":
                query_stmt = query_stmt.order_by(Prompt.title.asc())
            else:
                query_stmt = query_stmt.order_by(Prompt.title.desc())
        else:  # sort by "updated" (use id as proxy for creation/update order)
            if order == "asc":
                query_stmt = query_stmt.order_by(Prompt.id.asc())
            else:
                query_stmt = query_stmt.order_by(Prompt.id.desc())

        # Fetch limit + 1 to determine if there are more results
        query_stmt = query_stmt.limit(limit + 1)

        result = await session.execute(query_stmt)
        prompts = list(result.scalars().all())

        # Determine next cursor
        next_cursor = None
        if len(prompts) > limit:
            prompts = prompts[:limit]
            next_cursor = prompts[-1].id

        return ListPromptsResponse(
            prompts=[_to_response(p) for p in prompts],
            next_cursor=next_cursor,
        )

    except SQLAlchemyError as e:
        logger.error(f"Database error listing prompts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list prompts")


@router.get("/global", response_model=ListPromptsResponse)
async def list_global_prompts(
    current_user: DBUser,
    session: DatabaseSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
):
    """List all global prompts for the current user."""
    try:
        query_stmt = (
            select(Prompt)
            .where(Prompt.user_id == current_user.id, Prompt.is_global.is_(True))
            .order_by(Prompt.id.desc())
            .limit(limit)
        )

        result = await session.execute(query_stmt)
        prompts = list(result.scalars().all())

        return ListPromptsResponse(
            prompts=[_to_response(p) for p in prompts],
            next_cursor=None,
        )

    except SQLAlchemyError as e:
        logger.error(f"Database error listing global prompts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list global prompts")


@router.get("/snippets", response_model=ListPromptsResponse)
async def list_snippet_prompts(
    current_user: DBUser,
    session: DatabaseSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
):
    """List all snippet (non-global) prompts for the current user."""
    try:
        query_stmt = (
            select(Prompt)
            .where(Prompt.user_id == current_user.id, Prompt.is_global.is_(False))
            .order_by(Prompt.id.desc())
            .limit(limit)
        )

        result = await session.execute(query_stmt)
        prompts = list(result.scalars().all())

        return ListPromptsResponse(
            prompts=[_to_response(p) for p in prompts],
            next_cursor=None,
        )

    except SQLAlchemyError as e:
        logger.error(f"Database error listing snippet prompts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list snippet prompts")


@router.post("", response_model=PromptResponse, status_code=status.HTTP_201_CREATED)
async def create_prompt(
    request: CreatePromptRequest,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Create a new prompt for the current user."""
    try:
        prompt = Prompt(
            user_id=current_user.id,
            title=request.title,
            content=request.content,
            is_global=request.is_global,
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


@router.get("/{prompt_id}", response_model=PromptResponse)
async def get_prompt(
    prompt_id: int,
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
    prompt_id: int,
    request: UpdatePromptRequest,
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

        # Update only provided fields
        if request.title is not None:
            prompt.title = request.title
        if request.content is not None:
            prompt.content = request.content
        if request.is_global is not None:
            prompt.is_global = request.is_global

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
    prompt_id: int,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Delete a prompt by ID."""
    try:
        # First check if the prompt exists and belongs to the user
        query_stmt = select(Prompt).where(Prompt.id == prompt_id, Prompt.user_id == current_user.id)

        result = await session.execute(query_stmt)
        prompt = result.scalar_one_or_none()

        if not prompt:
            raise HTTPException(status_code=404, detail="Prompt not found")

        # Delete the prompt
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
