from textwrap import dedent

from jinja2 import Template
from pydantic_ai import RunContext
from pydantic_ai.messages import ModelMessage

from agent.context import Dependencies

user_prompt_template: Template = Template(  # pyright: ignore[reportAny]
    dedent(
        """
{%- if attachments %}
    <attachments>
        {%- for att in attachments %}
            <attachment name="{{att.filename}}">
                {{ att.content }}
            </attachment>
        {%- endfor %}
    </attachments>
{%- endif %}
{%- if document_context %}
    <current_document id="{{document_context.id}}" path="{{document_context.filepath}}">
        {{ document_context.html_content }}
    </current_document>
{%- endif %}
{%- if inline_context %}
    <selection_from_document>
        {{ inline_context }}
    </selection_from_document>
{%- endif %}
<user_instructions>
    {{ content }}
</user_instructions>
"""
    )
)


def embed_attachment_content(
    ctx: RunContext[Dependencies],
    messages: list[ModelMessage],
) -> list[ModelMessage]:
    context_applied = False
    for message in reversed(messages):
        if message.kind != "request":
            continue
        for part in reversed(message.parts):
            if part.part_kind != "user-prompt":
                continue
            document_context = None
            if not context_applied:
                context_applied = True
                document_context = {
                    "id": ctx.deps.document_id,
                    "filepath": ctx.deps.document_path,
                    "html_content": ctx.deps.document_context,
                }
            part.content = user_prompt_template.render(
                content=part.content,
                inline_context=ctx.deps.inline_context,
                document_context=document_context,
            )
    return messages
