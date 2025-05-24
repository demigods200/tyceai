import { AIEdit } from "@/tiptap/extensions/AIEdit/AIEdit"
import CustomColor from "@/tiptap/extensions/CustomColor"
import CustomFontFamily from "@/tiptap/extensions/CustomFontFamily"
import CustomDocument from "@/tiptap/extensions/Document"
import ExtendedList from "@/tiptap/extensions/ExtendedList"
import FontSize from "@/tiptap/extensions/FontSize"
import Indentation from "@/tiptap/extensions/Indentation"
import Page from "@/tiptap/extensions/Page"
import Spacing from "@/tiptap/extensions/Spacing"
import { UniqueID } from "@/tiptap/extensions/UniqueID"
import Color from "@tiptap/extension-color"
import FontFamily from "@tiptap/extension-font-family"
import Highlight from "@tiptap/extension-highlight"
import Image from "@tiptap/extension-image"
import Link from "@tiptap/extension-link"
import ListKeymap from "@tiptap/extension-list-keymap"
import Subscript from "@tiptap/extension-subscript"
import Superscript from "@tiptap/extension-superscript"
import Table from "@tiptap/extension-table"
import TableCell from "@tiptap/extension-table-cell"
import TableHeader from "@tiptap/extension-table-header"
import TableRow from "@tiptap/extension-table-row"
import TextAlign from "@tiptap/extension-text-align"
import TextStyle from "@tiptap/extension-text-style"
import Underline from "@tiptap/extension-underline"
import StarterKit from "@tiptap/starter-kit"

const tiptapExtensions = [
  CustomDocument,
  StarterKit.configure({
    document: false,
  }),
  Page,
  Underline,
  Link.configure({
    openOnClick: true,
    defaultProtocol: "https",
    protocols: ["http", "https"],
  }),
  Image.configure({
    inline: true,
    allowBase64: true,
  }),
  CustomColor.configure({
    types: ["textStyle", "paragraph", "heading", "listItem"],
  }),
  CustomFontFamily.configure({
    types: ["textStyle", "paragraph", "heading", "listItem"],
  }),
  FontSize.configure({
    types: ["textStyle", "paragraph", "heading", "listItem"],
  }),
  Spacing.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  Highlight,
  Superscript,
  Subscript,
  ExtendedList,
  Indentation.configure({
    types: ["heading", "paragraph"],
  }),
  TextStyle,
  TextAlign.configure({
    defaultAlignment: "left",
    types: ["heading", "paragraph"],
  }),
  Table.configure({
    resizable: true,
    allowTableNodeSelection: true,
    handleWidth: 20,
  }),
  TableRow,
  TableHeader,
  TableCell,
  AIEdit,
  UniqueID,
]

export const readonlyExtension = [
  StarterKit,
  Underline,
  Link.configure({
    openOnClick: true,
    defaultProtocol: "https",
    protocols: ["http", "https"],
  }),
  Image.configure({
    inline: true,
    allowBase64: true,
  }),
  Color.configure({
    types: ["textStyle", "paragraph", "heading", "listItem"],
  }),
  FontFamily.configure({
    types: ["textStyle", "paragraph", "heading", "listItem"],
  }),
  FontSize,
  Indentation.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  Spacing.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  Highlight,
  Superscript,
  Subscript,
  ExtendedList,
  TextStyle,
  TextAlign.configure({
    defaultAlignment: "left",
    types: ["heading", "paragraph"],
  }),
  Table,
  TableRow,
  TableHeader,
  TableCell,
]

export default tiptapExtensions
