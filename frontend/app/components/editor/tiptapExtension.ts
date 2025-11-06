import { AIChanges } from "@/tiptap/extensions/AIChanges"
import { AIEdit } from "@/tiptap/extensions/AIEdit"
import Columns from "@/tiptap/extensions/Columns"
import CustomColor from "@/tiptap/extensions/CustomColor"
import CustomFontFamily from "@/tiptap/extensions/CustomFontFamily"
import CustomImage from "@/tiptap/extensions/CustomImage"
import CustomTextAlign from "@/tiptap/extensions/CustomTextAlign"
import CustomDocument from "@/tiptap/extensions/Document"
import ExtendedList from "@/tiptap/extensions/ExtendedList"
import ExtendedTableCell from "@/tiptap/extensions/ExtendedTable/cell"
import ExtendedTableHeader from "@/tiptap/extensions/ExtendedTable/header"
import TyceTableRow from "@/tiptap/extensions/ExtendedTable/row"
import ExtendedTableView from "@/tiptap/extensions/ExtendedTable/view"
import { FindReplace } from "@/tiptap/extensions/FindReplace"
import FontSize from "@/tiptap/extensions/FontSize"
import Indentation from "@/tiptap/extensions/Indentation"
import Page from "@/tiptap/extensions/Page"
import Spacing from "@/tiptap/extensions/Spacing"
import Tab from "@/tiptap/extensions/Tab"
import { TrailingNode } from "@/tiptap/extensions/TrailingNode"
import { UniqueID } from "@/tiptap/extensions/UniqueID"
import BulletList from "@tiptap/extension-bullet-list"
import Color from "@tiptap/extension-color"
import FontFamily from "@tiptap/extension-font-family"
import Highlight from "@tiptap/extension-highlight"
import Image from "@tiptap/extension-image"
import Link from "@tiptap/extension-link"
import ListItem from "@tiptap/extension-list-item"
import OrderedList from "@tiptap/extension-ordered-list"
import Subscript from "@tiptap/extension-subscript"
import Superscript from "@tiptap/extension-superscript"
import Table from "@tiptap/extension-table"
import TableRow from "@tiptap/extension-table-row"
import TextAlign from "@tiptap/extension-text-align"
import TextStyle from "@tiptap/extension-text-style"
import Underline from "@tiptap/extension-underline"
import StarterKit from "@tiptap/starter-kit"

export const editSupported = [
  Underline,
  Link,
  CustomColor,
  CustomFontFamily,
  FontSize,
  Spacing,
  ExtendedList,
  Indentation.configure({
    types: ["heading", "paragraph"],
  }),
  CustomTextAlign.configure({
    types: ["heading", "paragraph"],
  }),
  ExtendedTableCell,
  Columns,
]

const tiptapExtensions = [
  CustomDocument,
  StarterKit.configure({
    document: false,
    code: false,
    codeBlock: false,
    listItem: false,
    bulletList: false,
    orderedList: false,
  }),
  Page,
  BulletList.extend({
    marks: "insertion deletion modification",
  }),
  OrderedList.extend({
    marks: "insertion deletion modification",
  }),
  ListItem.extend({
    marks: "insertion deletion modification",
  }),
  Underline,
  Link.configure({
    openOnClick: true,
    defaultProtocol: "https",
    protocols: ["http", "https"],
  }),
  CustomImage.configure({
    inline: true,
    allowBase64: true,
  }),
  CustomColor.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  CustomFontFamily.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  FontSize.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  Spacing.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  // NodeHighlight,
  Highlight.configure({ multicolor: true }),
  Superscript,
  Subscript,
  ExtendedList,
  Indentation.configure({
    types: ["heading", "paragraph"],
  }),
  TextStyle,
  CustomTextAlign.configure({
    defaultAlignment: "left",
    types: ["heading", "paragraph"],
  }),
  Table.extend({
    marks: "insertion deletion modification",
  }).configure({
    resizable: true,
    allowTableNodeSelection: true,
    View: ExtendedTableView,
  }),
  TyceTableRow.extend({
    marks: "insertion deletion modification",
  }),
  ExtendedTableHeader.extend({
    marks: "insertion deletion modification",
  }),
  ExtendedTableCell.extend({
    marks: "insertion deletion modification",
  }),
  AIEdit,
  Tab,
  FindReplace,
  UniqueID,
  AIChanges,
  TrailingNode.configure({ notAfter: ["AIEdit"] }),
  Columns,
]

export const readonlyExtension = [
  StarterKit,
  Underline,
  Link,
  CustomImage.configure({
    inline: true,
    allowBase64: true,
  }),
  Color.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  FontFamily.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  FontSize.configure({
    types: ["textStyle", "paragraph", "heading"],
  }),
  Spacing.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  Indentation.configure({
    types: ["heading", "paragraph", "listItem"],
  }),
  Highlight.configure({ multicolor: true }),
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
  ExtendedTableHeader,
  ExtendedTableCell,
  Tab,
  UniqueID,
  Columns,
]

export default tiptapExtensions
