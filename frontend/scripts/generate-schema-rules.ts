import { writeFileSync } from "fs"
import { dirname, join } from "path"
import { fileURLToPath } from "url"
import { getSchema } from "@tiptap/core"

import tiptapExtensions from "../app/components/editor/tiptapExtension"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Shared mapping of Tiptap extension/node/mark names to HTML tags
const NODE_TAG_MAP: Record<string, string> = {
  paragraph: "p",
  heading: "h1, h2, h3, h4, h5, h6",
  bulletList: "ul",
  orderedList: "ol",
  listItem: "li",
  table: "table",
  tableRow: "tr",
  tableCell: "td",
  tableHeader: "th",
  horizontalRule: "hr",
  image: "img",
  hardBreak: "br",
  blockquote: "blockquote",
}

const MARK_TAG_MAP: Record<string, string> = {
  textStyle: "span",
  bold: "strong",
  italic: "em",
  underline: "u",
  strike: "s",
  link: "a",
}

interface AttributeInfo {
  name: string
  isStyle: boolean
  cssProperty?: string
}

interface NodeInfo {
  name: string
  htmlTag: string
  attributes: AttributeInfo[]
}

function getAttributeConfigFromExtensions(attrName: string, nodeName: string, extensionMap: Map<string, any>): any {
  // First check the node's own extension
  const nodeExtension = extensionMap.get(nodeName)
  if (nodeExtension?.config.addAttributes) {
    try {
      const attrs = nodeExtension.config.addAttributes()
      if (attrs[attrName]) {
        return attrs[attrName]
      }
    } catch (error) {
      // Skip
    }
  }

  // Then check all extensions for global attributes that apply to this node
  for (const [extName, extension] of extensionMap.entries()) {
    if (extName === nodeName) continue

    if (extension.config.addGlobalAttributes) {
      try {
        const globalAttrs = extension.config.addGlobalAttributes()
        for (const globalAttr of globalAttrs) {
          if (!globalAttr.attributes || !globalAttr.types) continue
          if (!globalAttr.types.includes(nodeName)) continue

          if (globalAttr.attributes[attrName]) {
            return globalAttr.attributes[attrName]
          }
        }
      } catch (error) {
        // Skip
      }
    }
  }

  return null
}

function checkIfStyleAttribute(attrName: string, config: any): boolean {
  // Check if parseHTML reads from element.style
  if (config.parseHTML) {
    const parseHTMLStr = config.parseHTML.toString()
    if (parseHTMLStr.includes("element.style") || parseHTMLStr.includes(".style.")) {
      return true
    }
  }

  // Check if renderHTML returns style object
  if (config.renderHTML) {
    const renderHTMLStr = config.renderHTML.toString()
    if (renderHTMLStr.includes("style:") || renderHTMLStr.includes('style"')) {
      return true
    }
  }

  // Common style-based attribute names
  const styleAttributes = [
    // Color & Background
    "color",
    "background",
    "backgroundColor",

    // Font
    "fontSize",
    "fontFamily",
    "fontWeight",
    "fontStyle",
    "textDecoration",

    // Spacing - Line & Paragraph
    "lineSpacing",
    "lineHeight",
    "beforeSpacing",
    "afterSpacing",

    // Indentation
    "leftIndent",
    "rightIndent",
    "firstLineIndent",
    "textIndent",

    // Alignment
    "textAlign",
    "verticalAlign",

    // Margins (for blocks and images)
    "marginTop",
    "marginBottom",
    "marginLeft",
    "marginRight",

    // Padding (for table cells and boxes)
    "paddingTop",
    "paddingBottom",
    "paddingLeft",
    "paddingRight",

    // Borders
    "borderTop",
    "borderBottom",
    "borderLeft",
    "borderRight",
    "borderWidth",
    "borderStyle",
    "borderColor",

    // Dimensions
    "width",
    "height",
    "minWidth",
    "maxWidth",
    "minHeight",
    "maxHeight",

    // List styling
    "listStyleType",
    "listStyle",

    // Display & Position
    "display",
    "position",
    "top",
    "left",
    "right",
    "bottom",
  ]

  return styleAttributes.includes(attrName)
}

function inferCSSProperty(attrName: string, config: any): string {
  // Try to extract from renderHTML
  if (config.renderHTML) {
    const renderHTMLStr = config.renderHTML.toString()

    // Look for patterns like "margin-top:", "padding-left:", etc.
    const cssPropertyMatch = renderHTMLStr.match(/["`]([a-z-]+):\s*\$\{|style:\s*["`]([a-z-]+):/)
    if (cssPropertyMatch) {
      return cssPropertyMatch[1] || cssPropertyMatch[2]
    }

    // Look for template literals with style properties
    const styleMatch = renderHTMLStr.match(/([a-z-]+):\s*\$\{/)
    if (styleMatch) {
      return styleMatch[1]
    }
  }

  // Fallback to converting camelCase to kebab-case
  return attrName.replace(/([A-Z])/g, "-$1").toLowerCase()
}

function getHTMLTag(extension: any): string | null {
  const name = extension.name

  // Check node and mark mappings
  if (NODE_TAG_MAP[name]) {
    return NODE_TAG_MAP[name]
  }
  if (MARK_TAG_MAP[name]) {
    return MARK_TAG_MAP[name]
  }

  // Try to infer from parseHTML
  try {
    if (extension.config.parseHTML) {
      const parseHTML = extension.config.parseHTML()
      if (Array.isArray(parseHTML) && parseHTML.length > 0) {
        const firstRule = parseHTML[0]
        if (typeof firstRule.tag === "string") {
          return firstRule.tag
        }
      }
    }
  } catch (error) {
    // Silently skip
  }

  return null
}

function processSchemaType(typeName: string, typeSpec: any, htmlTag: string, extensionMap: Map<string, any>): NodeInfo {
  const attributes: AttributeInfo[] = []

  // Get all attributes from the compiled schema
  const schemaAttrs = typeSpec.spec.attrs || {}
  for (const attrName of Object.keys(schemaAttrs)) {
    // Get the attribute config from extensions to check parseHTML/renderHTML
    const attrConfig = getAttributeConfigFromExtensions(attrName, typeName, extensionMap)

    // console.log(attrName, attrConfig, attrConfig?.rendered)
    // Skip attributes that are not rendered (internal Tiptap attributes like 'level' in headings)
    if (attrConfig && attrConfig.rendered === false) {
      continue
    }
    // Determine if it's a style attribute
    const isStyle = attrConfig ? checkIfStyleAttribute(attrName, attrConfig) : checkIfStyleAttribute(attrName, {})

    // Infer CSS property name if it's a style attribute
    let cssProperty = undefined
    if (isStyle) {
      cssProperty = attrConfig ? inferCSSProperty(attrName, attrConfig) : inferCSSProperty(attrName, {})
    }

    attributes.push({
      name: attrName,
      isStyle,
      cssProperty,
    })
  }

  return {
    name: typeName,
    htmlTag,
    attributes,
  }
}

function groupByHTMLTag(nodes: NodeInfo[]): Map<string, NodeInfo[]> {
  const grouped = new Map<string, NodeInfo[]>()

  for (const node of nodes) {
    if (!grouped.has(node.htmlTag)) {
      grouped.set(node.htmlTag, [])
    }
    grouped.get(node.htmlTag)!.push(node)
  }

  return grouped
}

function generateMarkdownTable(nodes: NodeInfo[]): string {
  const grouped = groupByHTMLTag(nodes)
  const rows: string[] = []

  // Define desired order for HTML tags
  // Block-level nodes first, then inline formatting marks
  const tagOrder = [
    // Block-level structural nodes
    "p",
    "h1, h2, h3, h4, h5, h6",
    "ul",
    "ol",
    "li",
    "table",
    "tr",
    "th",
    "td",
    "hr",
    "blockquote",

    // Inline formatting marks
    "span",
    "strong",
    "em",
    "u",
    "s",
    "a",

    // Special inline elements
    "img",
  ]

  for (const tag of tagOrder) {
    const nodeList = grouped.get(tag)
    if (!nodeList || nodeList.length === 0) continue

    // Merge attributes from all nodes with the same tag
    const allAttributes = new Set<string>()
    const allStyleAttributes = new Set<string>()

    for (const node of nodeList) {
      for (const attr of node.attributes) {
        if (attr.name === "id") continue // Skip id attribute as it's added automatically

        if (attr.isStyle && attr.cssProperty) {
          allStyleAttributes.add(attr.cssProperty)
        } else if (!attr.isStyle) {
          allAttributes.add(attr.name)
        }
      }
    }

    // Format attributes
    const regularAttrs = allAttributes.size > 0 ? Array.from(allAttributes).sort().join(", ") : "N/A"
    const styleAttrs = allStyleAttributes.size > 0 ? Array.from(allStyleAttributes).sort().join(", ") : "N/A"

    rows.push(`| ${tag.padEnd(22)} | ${regularAttrs.padEnd(54)} | ${styleAttrs.padEnd(85)} |`)
  }

  // Header
  const header = `| Tag                    | Attributes                                             | Style Attributes                                                                      |
| ---------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- |`

  return header + "\n" + rows.join("\n")
}

function flattenExtensions(extensions: any[]): any[] {
  const flattened: any[] = []

  for (const extension of extensions) {
    flattened.push(extension)

    // If extension has addExtensions method (like StarterKit), recursively flatten its nested extensions
    if (extension.config && typeof extension.config.addExtensions === "function") {
      try {
        // Call addExtensions with the extension as context so it has access to this.options
        const nestedExtensions = extension.config.addExtensions.call(extension)
        if (Array.isArray(nestedExtensions)) {
          flattened.push(...flattenExtensions(nestedExtensions))
        }
      } catch (error) {
        console.error(`Failed to flatten extensions for ${extension.name}:`, error)
      }
    }
  }

  return flattened
}

function generateSchemaDoc(): string {
  // Build a map of extension name to extension instance for attribute config lookup
  // Flatten extensions to include nested ones (like heading inside StarterKit)
  const flattenedExtensions = flattenExtensions(tiptapExtensions)
  const extensionMap = new Map<string, any>()
  for (const extension of flattenedExtensions) {
    extensionMap.set(extension.name, extension)
  }

  // Get the compiled ProseMirror schema - this already has all attributes merged
  const schema = getSchema(tiptapExtensions)

  // Build a map of node name to HTML tag
  // Use NODE_TAG_MAP directly for known node names (more reliable than extension lookup)
  const nodeNameToTag = new Map<string, string>()

  // First, use NODE_TAG_MAP for known nodes
  for (const [nodeName, htmlTag] of Object.entries(NODE_TAG_MAP)) {
    if (schema.nodes[nodeName]) {
      nodeNameToTag.set(nodeName, htmlTag)
    }
  }

  // Then try extensions for any nodes not in tagMap
  for (const extension of tiptapExtensions) {
    if (!nodeNameToTag.has(extension.name)) {
      const htmlTag = getHTMLTag(extension)
      if (htmlTag) {
        nodeNameToTag.set(extension.name, htmlTag)
      }
    }
  }

  // Finally, try to infer from schema node specs for any remaining nodes
  for (const [nodeName, nodeType] of Object.entries(schema.nodes)) {
    if (nodeNameToTag.has(nodeName)) continue // Already mapped

    // Try to get HTML tag from parseHTML in the spec
    if (nodeType.spec.parseHTML) {
      try {
        const parseHTML = nodeType.spec.parseHTML
        const rules = typeof parseHTML === "function" ? parseHTML() : parseHTML
        if (Array.isArray(rules) && rules.length > 0 && rules[0].tag) {
          nodeNameToTag.set(nodeName, rules[0].tag)
        }
      } catch (error) {
        // Skip
      }
    }
  }

  // Extract node information from the compiled schema
  const nodes: NodeInfo[] = []

  for (const [nodeName, nodeType] of Object.entries(schema.nodes)) {
    const htmlTag = nodeNameToTag.get(nodeName)
    if (!htmlTag) {
      continue // Skip nodes without HTML tag mapping (e.g., "doc", "text")
    }

    nodes.push(processSchemaType(nodeName, nodeType, htmlTag, extensionMap))
  }

  // Process marks (inline formatting like textStyle -> span, bold -> strong, etc.)
  for (const [markName, markType] of Object.entries(schema.marks)) {
    const htmlTag = MARK_TAG_MAP[markName]
    if (!htmlTag) continue // Skip marks without HTML tag mapping

    nodes.push(processSchemaType(markName, markType, htmlTag, extensionMap))
  }

  // Generate markdown
  let markdown = `# Supported HTML Tags and Attributes for generation
`

  markdown += generateMarkdownTable(nodes)

  return markdown
}

// Main execution
console.log("Generating Tiptap schema documentation...")

const schemaDoc = generateSchemaDoc()
const outputPath = join(__dirname, "../../backend/app/agent/toolsets/document/schema_rules.md")

writeFileSync(outputPath, schemaDoc, "utf-8")

console.log(`✓ Schema documentation generated at: ${outputPath}`)
console.log(`✓ Total extensions processed: ${tiptapExtensions.length}`)
