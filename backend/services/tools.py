from typing import TypedDict


class ToolDefinition(TypedDict):
    type: str
    function: dict


generate_questions_tool: ToolDefinition = {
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

search_knowledge_base_tool: ToolDefinition = {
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
                    "maximum": 6,
                },
            },
            "required": ["query_text", "n_documents"],
        },
    },
}
