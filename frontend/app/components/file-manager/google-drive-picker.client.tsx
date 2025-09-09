// @ts-nocheck - This file uses google drive web component that doesn't have types

import { useEffect, useRef } from "react"

import "@googleworkspace/drive-picker-element"

import useUser from "@/hooks/use-user"
import { S3Folder, S3FolderExtensions } from "@/services/allServices"
import mime from "mime"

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
  token,
}: {
  onPick: (files: DriveFile[]) => void
  title: string
  onClose: () => void
  token: string | undefined
}) {
  const ref = useRef(null)
  const user = useUser()

  const domain = user?.email?.split("@").at(1) ?? ""
  const folderSupport = import.meta.env.VITE_DRIVE_FOLDER_DOMAINS.split(",").includes(domain)

  useEffect(() => {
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

  const googleMimes = [
    "application/vnd.google-apps.document",
    "application/vnd.google-apps.spreadsheet",
    "application/vnd.google-apps.presentation",
  ]

  const supportedMimes = S3FolderExtensions[S3Folder.DOCUMENTS]
    .map((ext) => mime.getType(ext))
    .filter(Boolean)
    .concat(...googleMimes)

  return (
    token && (
      <drive-picker
        ref={ref}
        oauth-token={token}
        // client-id format {app-id}-{identifier}.apps.googleusercontent.com
        app-id={import.meta.env.VITE_GOOGLE_CLIENT_ID.split("-").at(0)}
        client-id={import.meta.env.VITE_GOOGLE_CLIENT_ID}
        multiselect
        title={title}>
        <drive-picker-docs-view
          include-folders="true"
          owned-by-me="true"
          mime-types={supportedMimes}
          select-folder-enabled={folderSupport.toString()}></drive-picker-docs-view>
        <drive-picker-docs-view
          enable-drives="true"
          include-folders="true"
          mime-types={supportedMimes}
          select-folder-enabled={folderSupport.toString()}></drive-picker-docs-view>
      </drive-picker>
    )
  )
}
