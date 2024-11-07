from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from typing import AsyncGenerator, List
import json
import asyncio
from uuid import uuid4

from models.chat import ChatRequest
from services.chat_service import ChatService
    

router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("/send")
async def send_message(chat_request: ChatRequest) -> StreamingResponse:
    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService()
        
        try:
            async for chunk in chat_service.generate_response(
                messages=chat_request.messages,
                chat_type=chat_request.chat_type
            ):
                yield f"data: {json.dumps({'content': chunk})}\n\n"
                
        except Exception as e:
            print("ERROR: ", str(e))
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream"
    )

