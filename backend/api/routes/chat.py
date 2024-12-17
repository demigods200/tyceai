import json
from typing import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from models.chat import ChatRequest, GenerateQuestionsRequest, GenerateQuestionsResponse
from services.chat_service import ChatService

router = APIRouter(prefix="/chat", tags=["chat"])

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "generate_questions",
            "description": "generate_functions generates a list of questions that will help generate a contract by filling the answers into the template. This tool should be triggered when user provides significant information that provide context of the deal/project that will be used in contract generation AND when user selects most similar project from the list of projects provided. generate_questions is never triggered when there isn't any significant information in the message history like scope of project or timeline or pricing.",
            "parameters": {
                "type": "object",
                "properties": {
                    "template_url": {
                        "type": "string",
                        "description": "The S3 URL/path of the template file to generate questions from.",
                    },
                    "significant_project_info": {
                        "type": "string",
                        "description": "Signficant project information about the project/deal that will be used in contract generation. For example: scope, requirements, timeline, pricing, etc.",
                    },
                },
                "required": ["template_url", "significant_project_info"],
            },
        },
    }
]


@router.post("/send")
async def send_message(chat_request: ChatRequest) -> StreamingResponse:
    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = await ChatService.create()
        try:
            async for chunk in chat_service.generate_response(messages=chat_request.messages, tools=TOOLS):
                # If the chunk is a string, it's content
                if isinstance(chunk, str):
                    json_chunk = json.dumps({"content": chunk})
                    yield f"data: {json_chunk}\n\n"
                # If the chunk is a dict, it's a tool call (note OpenAI format), still assistant role
                elif isinstance(chunk, dict):  # this is not streaming, it was "accumulated" into single chunk
                    json_chunk = json.dumps({"tool_calls": [chunk]})
                    yield f"data: {json_chunk}\n\n"

        except Exception as e:
            print("ERROR: ", str(e))
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/generate-questions", response_model=GenerateQuestionsResponse)
async def generate_questions(request: GenerateQuestionsRequest):
    chat_service = await ChatService.create()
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
