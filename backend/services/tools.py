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
        "description":
            "This tool `edit` can be used to edit a block in the document. This tool can only be called when there is a Tiptap document given in the context."
            "This tool can only edit 1 whole Node block that is given in the `flattened_structure`."
            "This tool can be applied in parallel, i.e. multiple times within a single conversation turn, as there can be multiple edit blocks to be applied to the document."
            "`comment_on_edit` and `edit` parameters should be consistent with each other and refer to the same edit.",
        "parameters": {
            "type": "object",
            "required": ["comment_on_edit", "edit"],
            "additionalProperties": False,
            "properties": {
                "comment_on_edit": {
                    "type": "string", "description": "A detailed comment of the user's requested prompt and the `edit` operation to be made. Do not write any HTML here. This `comment_on_edit` is just a commentary of the `edit` operation to be made but the main content is in the `edit.content`."
                },
                "edit": {
                    "type": "object",
                    "required": ["type", "content", "json_pointer"],
                    "description": "The edit operation to be applied to the Tiptap Editor. The edit should only edit the node/section/part of the document that is most relevant to user's prompt AND for which the json_pointer location is given in input prompt.",
                    "properties": {
                        "type": {
                            "type": "string",
                            "enum": ["replace", "insert", "delete"],
                            "description":
                                "Type of edit operation to perform, can only be one of the following: replace, insert, delete."
                                "Replace: replace operation has to fully replace the node block that is given in the `flattened_structure`. i.e. It cannot span multiple node blocks that were given in the `flattened_structure`."
                                "Insert: The `content` should be the new content that will be inserted. The insertion location would be appended to the json_pointer location that you generate."
                                "Delete: The `content` should just be <p></p> and the deletion location would be the json_pointer location that you generate that references one of the json_pointers in the `flattened_structure`."
                        },
                        "content": {
                            "type": "string",
                            "description": "The new content to be inserted or used for replacement, in HTML format, this will be applied to the Tiptap Editor. Should be consistent with the `comment_on_edit` parameter."
                        },
                        "json_pointer": {
                            "type": "string",
                            "description": "The json_pointer location of the edit in the document."
                        },
                    }
                }
            },
        },
    },
}


# edit_tool: ToolDefinition = {
#     "type": "function",
#     "function": {
#         "name": "edit",
#         "description":
#             "This tool `edit` can be used to edit a block in the document. This tool can only be called when there is a Tiptap document given in the context."
#             "This tool can only edit 1 whole Node block that is given in the `flattened_structure`."
#             "This tool can be applied in parallel, i.e. multiple times within a single conversation turn, as there can be multiple edit blocks to be applied to the document.",
#         "parameters": {
#             "type": "object",
#             "required": ["analysis", "edit"],
#             "additionalProperties": False,
#             "properties": {
#                 "analysis": {
#                     "type": "string", "description": "A detailed analysis of the prompt and edit to be made in HTML format. Do not write any HTML here."
#                 },
#                 "edit": {
#                     "type": "object",
#                     "required": ["type", "content", "range"],
#                     "description": "The edit operation to be applied to the Tiptap Editor. The edit should only edit the node/section/part of the document that is most relevant to user's prompt AND for which the range is given in input prompt.",
#                     "properties": {
#                         "type": {
#                             "type": "string",
#                             "enum": ["replace", "insert", "delete"],
#                             "description":
#                                 "Type of edit operation to perform, can only be one of the following: replace, insert, delete."
#                                 "Replace: replace operation has to be fully replace the node block that is given in the `flattened_structure`. i.e. It cannot span multiple node blocks' ranges that were given in the `flattened_structure`."
#                                 "Insert: The `content` should be the new content that will be inserted. The `range` can only be between the node blocks in the `flattened_structure`."
#                                 "Delete: The `content` should just be <p></p> and range should be the range positions from the `flattened_structure`."
#                         },
#                         "content": {
#                             "type": "string",
#                             "description": "The new content to be inserted or used for replacement, in HTML format, this will be applied to the Tiptap Editor."
#                         },
#                         "range": {
#                             "type": "object",
#                             "required": ["from", "to"],
#                             "properties": {
#                                 "from": {
#                                     "type": "integer",
#                                     "description": "Starting position of the edit of the Range in the document where edit will be applied. You can only reference the positions given in the `flattened_structure`."
#                                 },
#                                 "to": {
#                                     "type": "integer",
#                                     "description": "Ending position of the edit of the Range in the document where edit will be applied. You can only reference the positions given in the `flattened_structure`."
#                                 }
#                             }
#                         },
#                     }
#                 }
#             },
#         },
#     },
# }


# # "single-stage" tool
# generate_html_tool: ToolDefinition = {
#     "type": "function",
#     "function": {
#         "name": "generate_html",
#         "description": "This tool `generate_html` can be used to generate HTML content. The HTML content will be returned in the Tiptap HTML format that can be applied to the Tiptap Editor.",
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

# # "two-stage" tool: 1) is_generate_html -> 2) generate_html
# is_generate_html_tool: ToolDefinition = {
#     "type": "function",
#     "function": {
#         "name": "is_generate_html",
#         "description": "This tool `is_generate_html` can be used to invoke a function call to produce HTML content. The function call will be `generate_html` and will return HTML that's compatible with the Tiptap Editor.",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "filepath": {"type": "string", "description": "The filepath of the document to be edited."},
#             },
#             "required": ["filepath"],
#             "additionalProperties": False,
#         },
#     },
# }

# is_edit_document_tool: ToolDefinition = {
#     "type": "function",
#     "function": {
#         "name": "is_edit_document",
#         "description": "This tool `is_edit_document` can be used to edit a document. A document is a Word-like document in our custom Tiptap editor. The document is a JSON object internally in Tiptap JSON format, but presented to you in markdown format. This tool will return a list of 2 types of edit operations: 1) Delete and 2) Insert, which can delete or insert nodes in the document. The edit operations will be returned in JSON format which can then be applied on the document. The edit operations will be applied on the document in the order of the list."
#         "This tool should be triggered when: 1) user requests to edit the document OR 2) user adds a json document to the context documents."
#         "Note that the user doesn't and shouldn't know about Tiptap or its schema (e.g. Nodes).",
#         "parameters": {
#             "type": "object",
#             "properties": {
#                 "document_filepath": {
#                     "type": "string",
#                     "description": "Path of the document which will be edited."
#                 },

#             },
#             "required": ["document_filepath"],
#             "additionalProperties": False,
#         },
#     },
# }
