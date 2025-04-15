from typing import TypedDict


class ToolDefinition(TypedDict):
    type: str
    function: dict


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


edit_tool: ToolDefinition = {
    "type": "function",
    "function": {
        "name": "edit",
        "description": "This tool `edit` generates an Edit Block that can be applied to a specific block in the Tiptap Editor document identified by its unique `node_id`. "
        "It generates delete and/or insert operations on the target block. The `flattened_structure` provided in the context contains the `node_id` for each available block. "
        "If both delete and insert operations are generated, it acts as a 'replace' operation (delete first, then insert). At least one operation (delete or insert) must have non-empty content."
        "Assistant's response following this tool call should summarize or analyze the edit operation that you produced, you must not repeat the edit operation (i.e. the `content`) in your response!",
        "parameters": {
            "type": "object",
            "required": ["node_id", "delete_operation", "insert_operation"],
            "additionalProperties": False,
            "properties": {
                "node_id": {
                    "type": "string",
                    "description": "The unique identifier (`data-node-id`) of the document node block to be edited. This ID must correspond to one of the `node_id` values present in the `flattened_structure` provided in the prompt context.",
                },
                "delete_operation": {
                    "type": "object",
                    "required": ["content"],
                    "additionalProperties": False,
                    "properties": {
                        "content": {
                            "type": "string",
                            "description": "HTML content that represents the original state of the node which will be deleted or replaced."
                            "Can only be in HTML format, no markdown format anywhere at all!"
                            "It has to be a valid HTML content!"
                            "Do not return empty HTML tags."
                            "Return an empty string only if you are not deleting anything, i.e. only inserting.",
                        },
                    },
                },
                "insert_operation": {
                    "type": "object",
                    "required": ["content"],
                    "additionalProperties": False,
                    "properties": {
                        "content": {
                            "type": "string",
                            "description": "New HTML content that will be inserted. Provide an empty string if only deleting."
                            "Can only be in HTML format, no markdown format anywhere at all!"
                            "It has to be a valid HTML content!"
                            "Make use of heading <h1>, <h2>, <h3>, <h4>, <h5>, <h6> tags to structure the content as well as line break <br> tag to separate the content if it's appropriate."
                            "Return an empty string only if you are not inserting anything, i.e. only deleting.",
                        },
                    },
                },
            },
        },
    },
}


def edit_tool_fn() -> str:
    return "Edit could be applied to the Editor by the user."


# # Future generation of Edit tool, it will first generate HTML content that can result in
# # a multiple edit blocks when user clicks on Apply.
# edit_tool: ToolDefinition = {
#     "type": "function",
#     "function": {
#         "name": "edit",
#         "description": "This tool `edit` can be used to edit a block in the Tiptap Editor document.",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "content": {"type": "string", "description":
#                     "The HTML content to be applied to the Tiptap Editor."
#                     "For the contiguous lines that do not need to be changed, you can use a comment tag '<!-- rest of the content is unchanged -->' to indicate that the lines should not be changed and generate the rest of the content. '<!- - rest of the content is unchanged -->' is a comment tag that indicates the lines of the original html content that are not changed."
#                     "<example_of_output_content>"
#                         "<!-- rest of the content is unchanged -->"
#                         "This is new content that you will generate"
#                         "<!-- rest of the content is unchanged -->"
#                         "This is another new content that you will generate"
#                         "<!-- rest of the content is unchanged -->"
#                     "</example_of_output_content>"
#                     },
#             },
#             "required": ["content"],
#             "additionalProperties": False,
#         },
#     },
# }
