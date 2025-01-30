from typing import Annotated, Literal

from pydantic import BeforeValidator, Field

from utils.pydantic import CustomModel, empty_to_none


class Bold(CustomModel):
    type: Literal["bold"]


class Italic(CustomModel):
    type: Literal["italic"]


class Underline(CustomModel):
    type: Literal["underline"]


class Strike(CustomModel):
    type: Literal["strike"]


class Subscript(CustomModel):
    type: Literal["subscript"]


class Superscript(CustomModel):
    type: Literal["superscript"]


class Code(CustomModel):
    type: Literal["code"]


class Highlight(CustomModel):
    class Attrs(CustomModel):
        color: str

    type: Literal["highlight"]
    attrs: Attrs | None = Field(None)


class Link(CustomModel):
    class Attrs(CustomModel):
        href: str
        target: Literal["_blank"]

    type: Literal["link"]
    attrs: Attrs | None = Field(None)


class TextStyle(CustomModel):
    class Attrs(CustomModel):
        color: str | None = Field(default=None, description="hex code of color")
        fontFamily: str | None = Field(default=None)
        fontSize: Annotated[int | None, BeforeValidator(empty_to_none)] = Field(default=None)
        textAlign: Literal["left", "right", "center", "justify"] | None = Field(default=None)

    type: Literal["textStyle"]
    attrs: Attrs


Marks = Bold | Italic | Underline | Strike | Subscript | Superscript | Highlight | Link | TextStyle | Code
