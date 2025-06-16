from langchain_core.tools import tool

from models.chat import Edit, Edits


@tool(args_schema=Edits)
def generate_tool(edits: list[Edit]):
    """
    You will be given a task to create or update document content.

    Think thoroughly before creating edits for the document.

    Do not omit any detail from given documents. Make sure the document you generate is thorough and matches user's requested style

    If user gives you any document as reference, Make sure to copy everything from given reference.

    GENERATE ALL THE EDITS IN SINGLE TOOL CALL

    DO NOT SUMMARIZE. DO NOT MISS ANY DETAIL.

    DO NOT OUTPUT TOOL RESPONSE IN ASSISTANT MESSAGES

    DO NOT GENERATE SIMILAR RESPONSE FROM MESSAGE HISTORY. TRY TO GENERATE FRESH CONTENT IF USER REPEATS THEIR REQUEST
    """
    return True
