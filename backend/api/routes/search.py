from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from db.session import get_db
from models.search import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse
from services.search_service import SearchService

router = APIRouter(prefix="/knowledge-base", tags=["knowledge-base"])


@router.get("/search", response_model=SearchKnowledgeBaseResponse)
async def search_documents(request: SearchKnowledgeBaseRequest, session: AsyncSession = Depends(get_db)):
    search_service = SearchService()
    try:
        return await search_service.search_documents(session, request)
    except Exception as e:
        print(f"Error searching documents: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to search documents: {str(e)}")
