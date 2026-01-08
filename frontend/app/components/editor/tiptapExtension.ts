import { AIChanges } from "@/tiptap/extensions/AIChanges"
import { AIEdit } from "@/tiptap/extensions/AIEdit"
import CustomColor from "@/tiptap/extensions/CustomColor"
import CustomFontFamily from "@/tiptap/extensions/CustomFontFamily"
import CustomImage from "@/tiptap/extensions/CustomImage"
import CustomTextAlign from "@/tiptap/extensions/CustomTextAlign"
import CustomDocument from "@/tiptap/extensions/Document"
import ExtendedList from "@/tiptap/extensions/ExtendedList"
import ExtendedTableCell from "@/tiptap/extensions/ExtendedTable/cell"
import ExtendedTableHeader from "@/tiptap/extensions/ExtendedTable/header"
import TyceTableRow from "@/tiptap/extensions/ExtendedTable/row"
import TyceTable from "@/tiptap/extensions/ExtendedTable/table"
import ExtendedTableView from "@/tiptap/extensions/ExtendedTable/view"
import { FindReplace } from "@/tiptap/extensions/FindReplace"
import FontSize from "@/tiptap/extensions/FontSize"
import Indentation from "@/tiptap/extensions/Indentation"
import Spacing from "@/tiptap/extensions/Spacing"
import Tab from "@/tiptap/extensions/Tab"
import { PageKit } from "@/tiptap/extensions/TiptapPages"
import { threeColumnHeaderFooter } from "@/tiptap/extensions/TiptapPages/utils"
import { UniqueID } from "@/tiptap/extensions/UniqueID"
import Color from "@tiptap/extension-color"
import FontFamily from "@tiptap/extension-font-family"
import Highlight from "@tiptap/extension-highlight"
import Link from "@tiptap/extension-link"
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list"
import Subscript from "@tiptap/extension-subscript"
import Superscript from "@tiptap/extension-superscript"
import TextAlign from "@tiptap/extension-text-align"
import { TextStyle } from "@tiptap/extension-text-style"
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
  TyceTableRow,
]

const tiptapExtensions = [
  CustomDocument,
  PageKit.configure({
    pages: {
      header: threeColumnHeaderFooter({
        left: "Page header",
        center: "",
        right: "",
      }),
      footer: threeColumnHeaderFooter({
        left: "Page footer",
        center: "",
        right: "{page} of {total}",
      }),
      pageBreakBackground: "#f7f7f7",
    },
  }),
  StarterKit.configure({
    document: false,
    link: {
      openOnClick: true,
      defaultProtocol: "https",
      protocols: ["http", "https"],
    },
    code: false,
    codeBlock: false,
    listItem: false,
    bulletList: false,
    orderedList: false,
    // trailingNode: false,
  }),
  // Page,
  BulletList.extend({
    marks: "insertion deletion modification",
  }),
  OrderedList.extend({
    marks: "insertion deletion modification",
  }),
  ListItem.extend({
    marks: "insertion deletion modification",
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
  TyceTable.extend({
    marks: "insertion deletion modification",
  }).configure({
    resizable: false,
    allowTableNodeSelection: true,
    View: null,
    renderWrapper: false,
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
  // TrailingNode.configure({ notAfter: ["AIEdit"] }),
]

export const readonlyExtension = [
  StarterKit,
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
  TyceTable,
  TyceTableRow,
  ExtendedTableHeader,
  ExtendedTableCell,
  Tab,
  UniqueID,
]

export default tiptapExtensions
