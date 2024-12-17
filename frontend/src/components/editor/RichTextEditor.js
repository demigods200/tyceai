"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { uploadFilesToS3 } from "@/services/uploadService"

import { Spinner } from "@/components/ui/spinner"

const Editor = dynamic(() => import("@tinymce/tinymce-react").then((mod) => mod.Editor), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center">
      <Spinner size={50} />
    </div>
  ),
})

export default function RichTextEditor({ documentId }) {
  const editorRef = useRef(null)
  const saveTimeoutRef = useRef(null)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [isDocumentLoading, setIsDocumentLoading] = useState(true)
  const [initialContent, setInitialContent] = useState(null)
  const [documentLoadError, setDocumentLoadError] = useState(null)

  useEffect(() => {
    async function loadDocument() {
      if (!documentId) {
        setIsDocumentLoading(false)
        setDocumentLoadError("No document ID provided")
        return
      }

      setIsDocumentLoading(true)
      setDocumentLoadError(null)

      try {
        const s3Key = documentId
        const documentUrlResponse = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/s3/get-download-url?key=${encodeURIComponent(s3Key)}`,
        )
        if (!documentUrlResponse.ok) {
          throw new Error("Failed to get document URL")
        }
        const { url } = await documentUrlResponse.json()
        const documentResponse = await fetch(url)
        if (!documentResponse.ok) {
          throw new Error("Failed to load document")
        }
        const documentContent = await documentResponse.text()
        // TODO: remove this setTimeout and put loading=false in `finally` block, it's for demo purposes
        setTimeout(() => {
          setInitialContent(documentContent)
          setIsDocumentLoading(false)
        }, 3000)
      } catch (error) {
        console.error("Error loading document:", error)
        setDocumentLoadError("Error loading document. Please try again later.")
        setIsDocumentLoading(false)
      }
    }

    loadDocument()
  }, [documentId])

  const handleEditorChange = () => {
    // Don't save if we're still loading or have an error
    if (isDocumentLoading || documentLoadError || !documentId) return

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(() => {
      const content = editorRef.current.getContent()
      saveDocument(content)
    }, 2000)
  }

  const saveDocument = async (content) => {
    if (!documentId) return

    setIsSaving(true)
    try {
      const fileName = documentId
      const file = new File([content], fileName, { type: "text/html" })

      await uploadFilesToS3(
        [file],
        null,
        () => {
          setLastSaved(new Date())
        },
        null,
      )
    } catch (error) {
      // Error handling is already done in the onError callback
    } finally {
      setIsSaving(false)
    }
  }

  const initializeCustomPlugin = (editor) => {
    editor.ui.registry.addButton("createPromptField", {
      text: "Prompt Field",
      onAction: () => {
        openPromptDialog(editor)
      },
    })

    const openPromptDialog = (editor, fieldName = "", prompt = "") => {
      editor.windowManager.open({
        title: fieldName ? "Edit Prompt Field" : "Create Prompt Field",
        size: "large",
        initialData: {
          fieldName: fieldName,
          prompt: prompt,
        },
        body: {
          type: "panel",
          items: [
            {
              type: "input",
              name: "fieldName",
              label: "Field Name",
            },
            {
              type: "textarea",
              name: "prompt",
              label: "Prompt",
            },
          ],
        },
        buttons: [
          {
            type: "cancel",
            text: "Cancel",
          },
          {
            type: "submit",
            text: fieldName ? "Update" : "Insert",
            primary: true,
          },
        ],
        onSubmit: (api) => {
          const data = api.getData()
          if (fieldName) {
            // If editing, replace the existing node
            const selectedNode = editor.selection.getNode()
            if (selectedNode.classList.contains("prompt-field")) {
              selectedNode.setAttribute("data-field-name", data.fieldName)
              selectedNode.setAttribute("data-prompt", data.prompt)
              selectedNode.textContent = `${data.fieldName} | ${data.prompt}`
            }
          } else {
            // If creating new, insert at cursor
            const content = `<span class="prompt-field" contenteditable="false" data-field-name="${data.fieldName}" data-prompt="${data.prompt}">${data.fieldName} | ${data.prompt}</span>`
            editor.insertContent(content)
          }
          api.close()
        },
      })
    }

    // Add click handler for editing existing prompt fields
    editor.on("click", function (e) {
      const target = e.target
      if (target.classList.contains("prompt-field")) {
        const fieldName = target.getAttribute("data-field-name")
        const prompt = target.getAttribute("data-prompt")
        editor.selection.select(target) // Select the node before opening dialog
        openPromptDialog(editor, fieldName, prompt)
      }
    })
  }

  if (isDocumentLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Spinner size={50} />
      </div>
    )
  }

  if (documentLoadError) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-red-500">{documentLoadError}</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Document Header */}
      <div className="px-8 pt-4">
        <div className="max-w-[1000px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold">
              {documentId
                ?.split("/")
                .pop()
                .replace(/\.[^/.]+$/, "")}
            </h2>
            <span className="px-2 py-1 text-sm bg-gray-200 dark:bg-gray-800 rounded">DRAFT</span>
          </div>
          <div className="text-sm text-gray-500">
            {isSaving
              ? "Saving..."
              : lastSaved
                ? `Last saved ${new Date(lastSaved).toLocaleTimeString()}`
                : "Not Saved Yet"}
          </div>
        </div>
      </div>

      {/* Document Content */}
      <div className="flex-1 overflow-auto px-8 py-4 h-full">
        <div className="max-w-[1000px] mx-auto h-full">
          {initialContent !== null && (
            <Editor
              apiKey={process.env.NEXT_PUBLIC_TINYMCE_API_KEY}
              initialValue={initialContent}
              onInit={(evt, editor) => {
                editorRef.current = editor
                initializeCustomPlugin(editor)
              }}
              onEditorChange={handleEditorChange}
              init={{
                height: "100%",
                menubar: true,
                branding: false,
                resize: false,
                content_css:
                  documentId === "documents/Contract.html" ? "/CIBCDataMigrationAssessment_formatted.css" : undefined, // TODO: remove this
                highlight_on_focus: false,
                plugins: [
                  "advlist",
                  "autolink",
                  "lists",
                  "link",
                  "image",
                  "charmap",
                  "preview",
                  "anchor",
                  "searchreplace",
                  "visualblocks",
                  "code",
                  "fullscreen",
                  "insertdatetime",
                  "media",
                  "table",
                  "wordcount",
                  "pagebreak",
                ],
                toolbar:
                  "undo redo | createPromptField | blocks " +
                  "fontfamily fontsize | bold italic underline forecolor | alignleft aligncenter " +
                  "alignright alignjustify | bullist numlist outdent indent | " +
                  "removeformat pagebreak",
                pagebreak_split_block: true,
                content_style: `
                  body {
                    font-family:Helvetica,Arial,sans-serif;
                    font-size:14px;
                    max-width: 850px;  /* Limit content width like Google Docs */
                    margin: 0 auto;    /* Center the content */
                    padding: 40px 96px;  /* Add padding similar to Google Docs */
                  }
                  .prompt-field {
                    display: inline-flex;
                    align-items: center;
                    padding: 2px 6px;
                    background-color: #f8fafc;  /* Light gray background */
                    border: 1px solid #ccc;  /* Subtle border */
                    border-radius: 6px;
                    margin: 0 2px;
                    cursor: pointer;
                    font-size: 0.925em;
                    line-height: 1.4;
                    transition: all 0.2s ease;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
                  }
                  .prompt-field:hover {
                    background-color: #f1f5f9;
                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
                  }
                `,
                setup: (editor) => {
                  editor.on("init", () => {
                    editor.getContainer().style.height = "100%"
                  })
                },
                save_onsavecallback: () => {
                  saveDocument(editorRef.current.getContent())
                },
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
