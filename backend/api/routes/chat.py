import json
from typing import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from models.chat import ChatRequest, GenerateQuestionsRequest, GenerateQuestionsResponse
from services.chat_service import ChatService

router = APIRouter(prefix="/chat", tags=["chat"])

generate_questions_tool = {
    "type": "function",
    "function": {
        "name": "generate_questions",
        "description": "generate_functions generates a list of questions that will help generate a contract by filling the answers into the template. This tool should be triggered when user asks to provide more information for contract generation, or asks to answer questions or asks what other information is needed to generate a contract.",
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

search_knowledge_base_tool = {
    "type": "function",
    "function": {
        "name": "search_knowledge_base",
        "description": "Knowledge Base is a database of documents of a company's past projects. User can search for relevant past documents to help generate a contract. This tool should be triggered when user asks to search for relevant past documents from a knowledge base. The search is based on the `query_text` which is information about this new project that user is trying to generate a contract for. This information `query_text` is extracted from user's messages from the current chat thread/history about the project. User can also specify how many documents they are searching for which will be the `n_documents` parameter. The function call will return a list of Documents, where Document is a JSON object. The type of search that will be performed is a hybrid search - keyword and semantic search. Once the documents are returned after this tool call, AI assistant in the next message should summarize the content of the documents, the summary should be 2 sentences maximum for each document, it doesn't need to include any keywords.",
        "parameters": {
            "type": "object",
            "properties": {
                "query_text": {
                    "type": "string",
                    "description": "The query text to search for in the knowledge base. This is based on user's messages from the chat thread/history about the project. A part of this text_query should be a summary in full sentences which is used in semantic search, and one sentence should be a list of keywords which is used in keyword search. Could be 4 sentences maximum.",
                },
                "n_documents": {
                    "type": "number",
                    "description": "The number of documents of the hybrid search to return. If not specified, the default is 3.",
                    "minimum": 1,
                    "maximum": 5,
                },
            },
            "required": ["query_text", "n_documents"],
        },
    },
}

TOOLS = [generate_questions_tool, search_knowledge_base_tool]


@router.post("/send")
async def send_message(chat_request: ChatRequest) -> StreamingResponse:
    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService()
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
