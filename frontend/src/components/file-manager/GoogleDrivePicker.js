"use client"

import { useEffect, useRef, useState } from "react"

import "@googleworkspace/drive-picker-element"

import { AxiosError } from "axios"

import { apiClient } from "@/lib/http"
import { Button } from "../ui/button"

/**
 * @typedef {Object} DriveFile
 * @property {string} description - Description of the file
 * @property {string} embedUrl - URL for embedding the file
 * @property {string} iconUrl - URL of the file's icon
 * @property {string} id - Unique identifier for the file
 * @property {boolean} isShared - Whether the file is shared
 * @property {number} lastEditedUtc - Timestamp of last edit in UTC
 * @property {string} mimeType - MIME type of the file
 * @property {string} name - Name of the file
 * @property {string} organizationDisplayName - Display name of the organization
 * @property {string} serviceId - Service identifier
 * @property {number} sizeBytes - Size of the file in bytes
 * @property {"file" | "folder"} type - Type of the item
 * @property {string} url - URL to access the file
 */

/**
 * @param {Object} param0
 * @param {string} param0.variant
 * @param {string} param0.title
 * @param {string} param0.className
 * @param {string} param0.size
 * @param {React.ReactNode} param0.children
 * @param {(files: DriveFile[]) => void} param0.onPick
 */

export function GoogleDrivePicker({ variant, className, size, children, onPick, title }) {
  const ref = useRef(null)
  const [token, setToken] = useState()

  const resetToken = () => setToken()

  const initToken = () => {
    apiClient
      .get("/google/token")
      .then((response) => {
        setToken(response.data.access_token)
      })
      .catch((e) => {
        if (e instanceof AxiosError && e.status === 401) {
          window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/google/?next=${window.location}`
        } else {
          throw e
        }
      })
  }

  useEffect(() => {
    if (!ref.current) {
      return
    }
    const picker = ref.current
    const onPickHandler = (e) => onPick(e.detail.docs)

    picker.addEventListener("picker:picked", onPickHandler)
    picker.addEventListener("picker:canceled", resetToken)
    return () => {
      picker.removeEventListener("picker:picked", onPickHandler)
      picker.removeEventListener("picker:canceled", resetToken)
    }
  }, [token, onPick])

  return (
    <>
      <Button variant={variant} className={className} size={size} onClick={initToken}>
        {children}
      </Button>
      {token && (
        <drive-picker ref={ref} oauth-token={token} client-id={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID} multiselect title={title}>
          <drive-picker-docs-view
            enable-drives="default"
            include-folders="true"
            select-folder-enabled="true"
            view-id="DOCUMENTS"></drive-picker-docs-view>
        </drive-picker>
      )}
    </>
  )
}
