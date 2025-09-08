import { TextRun, type IRunOptions } from "docx"
import { DocxSerializerState } from "prosemirror-docx"

export class ExtendedDocxSerializerState extends DocxSerializerState {
  text(text: string | null | undefined, opts?: IRunOptions) {
    if (!text) return
    this.nextRunOpts = { ...this.nextParentParagraphOpts?.run, ...this.nextRunOpts }
    this.current.push(new TextRun({ text, ...this.nextRunOpts, ...opts }))
    delete this.nextRunOpts
  }
}
