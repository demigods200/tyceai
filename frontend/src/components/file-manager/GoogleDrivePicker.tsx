"use client"

import { useEffect, useRef, useState } from "react"

import "@googleworkspace/drive-picker-element"

import { S3Folder, S3FolderExtensions } from "@/services/s3Service"
import { AxiosError } from "axios"
import mime from "mime"

import { apiClient } from "@/lib/http"

/**
 * Drive file information returned by Google Drive Picker
 */
type DriveFile = {
  /** Description of the file */
  description: string
  /** URL for embedding the file */
  embedUrl: string
  /** URL of the file's icon */
  iconUrl: string
  /** Unique identifier for the file */
  id: string
  /** Whether the file is shared */
  isShared: boolean
  /** Timestamp of last edit in UTC */
  lastEditedUtc: number
  /** MIME type of the file */
  mimeType: string
  /** Name of the file */
  name: string
  /** Display name of the organization */
  organizationDisplayName: string
  /** Service identifier */
  serviceId: string
  /** Size of the file in bytes */
  sizeBytes: number
  /** Type of the item */
  type: "file" | "folder"
  /** URL to access the file */
  url: string
}

export default function GoogleDrivePicker({
  onPick,
  title,
  onClose,
}: {
  onPick: (files: DriveFile[]) => void
  title: string
  onClose: () => void
}) {
  const ref = useRef(null)
  const [token, setToken] = useState()

  const initToken = () => {
    if (token) {
      return
    }
    apiClient
      .get("/google/token")
      .then((response) => {
        setToken(response.data.access_token)
      })
      .catch((e) => {
        if (e instanceof AxiosError && e.status === 401) {
          window.location.href = `/drive/?next=${window.location}`
        } else {
          throw e
        }
      })
  }

  useEffect(() => {
    initToken()

    if (!ref.current) {
      return
    }
    const picker = ref.current
    const onPickHandler = (e) => {
      onPick(e.detail.docs)
      onClose()
    }

    picker.addEventListener("picker:picked", onPickHandler)
    picker.addEventListener("picker:canceled", onClose)
    return () => {
      picker.removeEventListener("picker:picked", onPickHandler)
      picker.removeEventListener("picker:canceled", onClose)
    }
  }, [token, onPick, onClose])

  const googleMimes = ["application/vnd.google-apps.document"]
  const supportedMimes = S3FolderExtensions[S3Folder.KNOWLEDGE_BASE_UPLOADS]
    .map((ext) => mime.getType(ext))
    .join(",")
    .concat(...googleMimes)

  return (
    token && (
      //@ts-ignore
      <drive-picker
        ref={ref}
        oauth-token={token}
        client-id={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}
        multiselect
        title={title}>
        {/* @ts-ignore */}
        <drive-picker-docs-view
          enable-drives="default"
          include-folders="true"
          mime-types={supportedMimes}
          select-folder-enabled="true"
          // @ts-ignore
          view-id="DOCUMENTS"></drive-picker-docs-view>
        {/* @ts-ignore */}
      </drive-picker>
    )
  )
}
