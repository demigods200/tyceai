"use client"

import { S3Folder } from "@/services/allServices"
import { generateSlug } from "random-word-slugs"

import { TyceFile } from "@/lib/fileUtils"

export function createNewDocument() {
  const slug = generateSlug(2, {
    format: "title",
    partsOfSpeech: ["adjective", "noun"],
    categories: {
      adjective: ["appearance", "color", "condition", "personality", "size"],
      noun: ["animals", "business", "food", "place", "technology", "thing"],
    },
  })

  const newDocumentName = `Untitled ${slug}.${TyceFile.Document}`
  const newDocumentUrl = `${S3Folder.DOCUMENTS}/${newDocumentName}`

  const params = new URLSearchParams(window.location.search)
  params.set("documentUrl", newDocumentUrl)
  // Use window.location instead of router.replace() to ensure a clean navigation
  window.location.href = `/workspace?${params.toString()}`
  return false
}
