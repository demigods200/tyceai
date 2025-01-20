from typing import Literal

from pydantic import BaseModel, Field


class Bold(BaseModel):
    type: Literal["bold"]


class Italic(BaseModel):
    type: Literal["italic"]


class Underline(BaseModel):
    type: Literal["underline"]


class Strike(BaseModel):
    type: Literal["strike"]


class Subscript(BaseModel):
    type: Literal["subscript"]


class Superscript(BaseModel):
    type: Literal["superscript"]


class Code(BaseModel):
    type: Literal["code"]


class Highlight(BaseModel):
    class Attrs(BaseModel):
        color: str

    type: Literal["highlight"]
    attrs: Attrs


class Link(BaseModel):
    class Attrs(BaseModel):
        href: str
        target: Literal["_blank"]

    type: Literal["link"]
    attrs: Attrs


class TextStyle(BaseModel):
    class Attrs(BaseModel):
        color: str | None = Field(description="hex code of color")
        fontFamily: str | None
        fontSize: int | None

    type: Literal["textStyle"]
    attrs: Attrs


Marks = Bold | Italic | Underline | Strike | Subscript | Superscript | Highlight | Link | TextStyle
