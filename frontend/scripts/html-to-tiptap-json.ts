import { readFileSync } from "fs"
import { generateJSON } from "@tiptap/html"

import tiptapExtensions from "@/components/editor/tiptapExtension"

const html = readFileSync(process.argv[2], { encoding: "utf8" })

const json = generateJSON(html, tiptapExtensions)

process.stdout.write(JSON.stringify(json, null, 2))
