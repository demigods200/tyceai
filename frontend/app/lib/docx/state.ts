import { TextRun, type IRunOptions } from "docx"
import { DocxSerializerStateAsync } from "prosemirror-docx"

export class ExtendedDocxSerializerState extends DocxSerializerStateAsync {
  text(text: string | null | undefined, opts?: IRunOptions) {
    if (!text) return
    this.nextRunOpts = { ...this.nextParentParagraphOpts?.run, ...this.nextRunOpts }
    this.current.push(new TextRun({ text, ...this.nextRunOpts, ...opts }))
    delete this.nextRunOpts
  }
}
