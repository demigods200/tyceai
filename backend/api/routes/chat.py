import json
from typing import AsyncGenerator

from fastapi import APIRouter, UploadFile
from fastapi.responses import StreamingResponse

from models.chat import ChatRequest, ChatAttachmentResponse
from services.chat_service import ChatService

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("/send")
async def send_message(chat_request: ChatRequest) -> StreamingResponse:
    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService()
        try:
            async for chunk in chat_service.generate_response(messages=chat_request.messages):
                # If the chunk is a string, it's content
                if isinstance(chunk, str):
                    json_chunk = json.dumps({"content": chunk})
                    yield f"data: {json_chunk}\n\n"
                # If the chunk is a dict, it's a tool call (note OpenAI format), still assistant role
                elif isinstance(chunk, dict):  # this is not streaming, it was "accumulated" into single chunk
                    json_chunk = json.dumps({"tool_calls": [chunk]})
                    yield f"data: {json_chunk}\n\n"

        except Exception as e:
            print("ERROR: in /send: ", str(e))
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/upload-attachment", response_model=ChatAttachmentResponse)
async def upload_attachment(file: UploadFile) -> ChatAttachmentResponse:
    """Upload and process a file attachment for chat.
    Handles both uploading to S3 and extracting markdown content synchronously."""

    chat_service = ChatService()
    try:
        result = await chat_service.upload_chat_attachment(file)
        return result
    except Exception as e:
        # Let the service handle specific exceptions and cleanup
        # Just pass through the HTTPException
        raise
