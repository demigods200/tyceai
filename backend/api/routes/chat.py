import json
from typing import AsyncGenerator

from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from models.chat import ChatRequest, GenerateQuestionsRequest, GenerateQuestionsResponse, ChatAttachmentResponse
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


@router.post("/generate-questions", response_model=GenerateQuestionsResponse)
async def generate_questions(request: GenerateQuestionsRequest):
    chat_service = ChatService()
    try:
        # 1. Read template from S3
        template_content = await chat_service.get_template_content(request.template_url)

        # 2. Extract prompt fields
        prompt_fields = chat_service.extract_prompt_fields(template_content)

        # 3. Generate questions using messages as context
        messages_content = "\n".join([f"{msg.role}: {msg.content}" for msg in request.messages])
        questions_json_str = await chat_service.generate_prompt_questions(
            prompt_fields=prompt_fields, messages_content=messages_content
        )

        # Parse and reformat the response
        questions_data = json.loads(questions_json_str)
        flattened_questions = []
        # Flatten the nested structure from generate_prompt_questions
        for field in questions_data.get("field_names", []):
            if "question" in field:
                flattened_questions.append({"question": field["question"]})

        return {"questions": flattened_questions}

    except Exception as e:
        print(f"Error generating questions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to generate questions: {str(e)}")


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
