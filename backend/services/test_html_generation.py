import asyncio
from litellm import acompletion
from openai import AsyncOpenAI, pydantic_function_tool

from models.chat import EditOperations, InsertOperation
from models.tiptap.node import Generation
from config import settings
from tools import is_edit_document_tool, is_generate_html_tool, generate_html_tool, edit_tool

import pprint as pp
import json


client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


def get_messages():
    similar_document_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/rag/output_files/Contract - CIBC - Data Migration Assessment.md"
    with open(similar_document_path, "r") as file:
        similar_document = file.read()

    citibank_meetings_notes_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/Citibank meeting notes.md"
    with open(citibank_meetings_notes_path, "r") as file:
        citibank_meetings_notes = file.read()

    citibank_meeting_prep_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/Citibank meeting prep.md"
    with open(citibank_meeting_prep_path, "r") as file:
        citibank_meeting_prep = file.read()


    simple_starting_document_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/simple_document.json"
    with open(simple_starting_document_path, "r") as file:
        simple_starting_document = file.read()

    first_page_of_template_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/first_page_of_template.json"
    with open(first_page_of_template_path, "r") as file:
        first_page_of_template = file.read()

    full_template_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/Contract_Template.json"
    with open(full_template_path, "r") as file:
        full_template = file.read()

    flattened_structure_path = "/Users/pabloescobar/Desktop/repos/tyce/backend/services/flattened_structure.txt"
    with open(flattened_structure_path, "r") as file:
        flattened_structure = file.read()

    # document_to_edit = json.loads(first_page_of_template)
    document_to_edit_path = full_template_path
    document_to_edit = json.loads(full_template)
    with open(document_to_edit_path.replace(".json", ".md"), "r") as file:
        document_to_edit_md = file.read()

    messages = [
        {
            "role": "system",
            "content": "You are an AI assistant for company employees as a chatbot, users can edit the document in the Editor and you can too via the edit tool."
        },
        {
            "role": "user",
            "content": "<context>"
                            "<context_documents>"
                                "<filepath>{filepath1}</filepath>"
                                "<content>{content1}</content>"
                                "<filepath>{filepath2}</filepath>"
                                "<content>{content2}</content>"
                            "</context_documents>"
                            "<document_to_edit>"
                                "<filepath>{filepath_to_edit}</filepath>"
                                "<content>{content_to_edit}</content>"
                                "<flattened_structure>{flattened_structure}</flattened_structure>"
                            "</document_to_edit>"
                       "</context>"
                       "<instructions>"
                            "Given the context documents, change the name of the company ABC to IBM Consulting."
                       "</instructions>".format(
                           filepath1=citibank_meeting_prep_path,
                           content1=citibank_meeting_prep,
                           filepath2=citibank_meetings_notes_path,
                           content2=citibank_meetings_notes,
                           filepath_to_edit=document_to_edit_path,
                           content_to_edit=document_to_edit_md,
                           flattened_structure=flattened_structure)
        }
    ]

    return messages, document_to_edit


async def call_ai(messages, tools, client=None):
    if client:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=messages,
            # temperature=0.7,
            # stream=False,
            tools=tools,
            tool_choice="auto",
            parallel_tool_calls=True,  # enable multiple tool calls in a single response
        )
    else:
        response = await acompletion(
                model="gpt-4o-mini",
                messages=messages,
                temperature=0.7,
                stream=False,
                tools=tools,
            tool_choice="auto",
            # response_format=Generation,
        )

    return response


def create_tool_message(tool_call_id, edit_operations):
    return {
        "role": "tool",
        "content": json.dumps(edit_operations),
        "tool_call_id": tool_call_id
    }


async def test_structured_output():
    messages, document_to_edit_json = get_messages()
    print("Starting...")

    try:
        # Stream the response
        response = await call_ai(messages, [edit_tool], client)


        pp.pprint(response.choices[0].message)
        print("--------------------------------"*2)
        messages.append(response.choices[0].message)

        # pp.pprint(json.loads(response.choices[0].message.content), width=120)

        if response.choices[0].message.tool_calls:
            for tool_call in response.choices[0].message.tool_calls:
                if tool_call.function.name == "edit":
                    pp.pprint(json.loads(tool_call.function.arguments), width=140)
                    print("--------------------------------"*2)
                    function_arguments = json.loads(tool_call.function.arguments)
                    function_response = "Generated edit operation is valid and could be applied to the Tiptap Editor."
                    messages.append(create_tool_message(tool_call.id, function_response))

        response = await call_ai(messages, [edit_tool], client)
        pp.pprint(response.choices[0].message.content)

    except Exception as e:
        print(f"Error occurred: {str(e)}")
        raise


if __name__ == "__main__":
    asyncio.run(test_structured_output())


"""
1. get_messages which should also contain a json document
2. generate EditOperations
3. post-process output (order by reverse pre-order)
4. apply changes to the Editor's state via Tiptap API
"""
