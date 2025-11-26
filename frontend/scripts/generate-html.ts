import { generateHTML } from "@tiptap/html"

import tiptapExtensions from "@/components/editor/tiptapExtension"

const json = JSON.parse(process.argv[2])

const html = generateHTML(json, tiptapExtensions)

process.stdout.write(html)
