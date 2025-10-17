from logging import getLogger

from lxml import html
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn
from tinycss2.ast import AtRule, ParseError, QualifiedRule
from tinycss2.parser import parse_stylesheet
from tinycss2.serializer import serialize

from app.agent.context import Dependencies

logger = getLogger(__name__)


def style_document_tool(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    css: str,
    explanation: str,
):
    """
    Tool to style document using CSS.
    - This tool could be called directly or after 'edit_document_tool' to style the contents of that tool.

    Args:
        document_id (str | None): The ID of the document to style, in UUID format.
        document_path (str | None): The path of the document to style, in string format.
        css (str): CSS styles to apply to the document.
            # Allowed Style Property
            | Style Property   | Default           | Minimum |
            | ---------------- | ----------------- | ------- |
            | line-height      | 1.38              | 1.2     |
            | margin-top       | 10pt              | -       |
            | margin-bottom    | 10pt              | -       |
            | text-align       | left              | -       |
            | color            | #000000           | -       |
            | font-size        | 12pt              | -       |
            | font-family      | Times New Roman   | -       |
            | text-indent      | 0pt               | -       |
            | margin-left      | 0pt               | -       |
            | margin-right     | 0pt               | -       |
            | padding-left     | 14.17pt           | -       |
            | border-top       | 1px solid #000000 | -       |
            | border-bottom    | 1px solid #000000 | -       |
            | border-left      | 1px solid #000000 | -       |
            | border-right     | 1px solid #000000 | -       |

            # Rules
            | Tag                    | Allowed Style Property                                                                                                    |
            | ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
            | p                      | line-height, margin-top, margin-bottom, text-align, font-size, font-family, color, text-indent, margin-left, margin-right |
            | h1, h2, h3, h4, h5, h6 | line-height, margin-top, margin-bottom, text-align, font-size, font-family, color, text-indent, margin-left, margin-right |
            | li                     | padding-left, margin-left, margin-right, line-height                                                                      |
            | span                   | color, font-size, font-family                                                                                             |
            | table                  | N/A                                                                                                                       |
            | tr                     | N/A                                                                                                                       |
            | th                     | color, background, border-top, border-bottom, border-left, border-right                                                   |
            | td                     | color, background, border-top, border-bottom, border-left, border-right                                                   |
            | hr                     | N/A                                                                                                                       |

            - Document background color is white. Think about readability while choosing colors.
            - Use single font-family. DO NOT add fallback to font-family.
            - Make sure the document uses single font-family. DO NOT mix multiple fonts in single document unless user explicitly requests it.
            - ALWAYS use 6 char hex codes for colors. DO NOT use other color formats.
        explanation (str): Explanation showing applied styles with visual samples in HTML format so that user can easily understand the styles applied.
            - Generate HTML that visually demonstrates each CSS style applied using actual sample elements.
            - For each selector/style group, create a labeled section with a sample element.
            - Use actual inline styles on the sample elements so users can see the exact formatting.
            - Each bullet point should be: `<span style=...>selector: styles</span>`
            - Example explanation in HTML format: <ul><li><span style=font-size: 12pt; line-height: 1.5; font-family: Times New Roman;">Paragraphs: 12pt Times New Roman, 1.5 line spacing</span></li><li><span style=font-size: 24pt; font-family: Arial; color: #1a1a1a; font-weight: bold;">Level 1 Headings: 24pt Arial, dark gray, bold</span></li><li><span style=background: #4a4a4a; color: #ffffff; padding: 4pt 8pt; border: 1px solid #000000;">Table Headers: dark gray background, white text, bordered</span></li></ul>
    """
    logger.info(f"Explanation: {explanation}")
    doc = ctx.deps.document
    if doc is None:
        raise ModelRetry("Missing document. Read document before calling style_document_tool")

    rules: list[AtRule | QualifiedRule | ParseError] = parse_stylesheet(  # pyright: ignore[reportUnknownVariableType]
        css, skip_comments=True, skip_whitespace=True
    )
    applied = False

    for rule in rules:
        if isinstance(rule, ParseError):
            raise ModelRetry(f"Invalid CSS: {rule.message}@{rule.source_line}:{rule.source_column}")

        selector = serialize(rule.prelude).strip()
        styles = serialize(rule.content).strip()
        elements = doc.cssselect(selector, translator="html")
        for element in elements:
            element.set("style", styles)
            applied = True

    if not applied:
        raise ModelRetry("Wrong document context. Use document from latest message")

    return ToolReturn(return_value=None, content=html.tostring(doc).decode())
