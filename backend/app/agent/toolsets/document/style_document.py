from lxml import html
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn
from tinycss2.ast import AtRule, ParseError, QualifiedRule
from tinycss2.parser import parse_stylesheet
from tinycss2.serializer import serialize

from app.agent.context import Dependencies


def style_document_tool(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    css: str,
):
    """
    Tool to style document using CSS.

    # Allowed Style Property

      | Style Property | Default           | Minimum |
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
    - Make sure the document uses single font-family. DO NOT mix multiple fonts in single document.
    - ALWAYS use 6 char hex codes for colors. DO NOT use anything else.

    Args:
        css (str): CSS styles
    """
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

    return ToolReturn(return_value=html.tostring(doc).decode())
