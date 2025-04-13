"use client"

import { useEffect, useRef, useState } from "react"

export default function HtmlRenderer({ htmlContent }) {
  const iframeRef = useRef(null)
  const [iframeHeight, setIframeHeight] = useState("30px")

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    // Adjust height after we render the content because parent's iframe height is fixed
    const adjustHeight = () => {
      if (iframe.contentWindow && iframe.contentWindow.document && iframe.contentWindow.document.body) {
        try {
          const body = iframe.contentWindow.document.body
          const html = iframe.contentWindow.document.documentElement
          // Use the max scrollHeight of body and html element for better accuracy
          const contentHeight = Math.max(body.scrollHeight, html.scrollHeight, body.offsetHeight, html.offsetHeight)
          const newHeight = Math.max(contentHeight, 30)
          setIframeHeight(`${newHeight}px`)
        } catch (e) {
          console.error("Error calculating iframe height:", e)
          setIframeHeight("50px") // Fallback height on error
        }
      } else {
        // Content window might not be ready immediately
        // Retry after a short delay if body isn't accessible
        setTimeout(adjustHeight, 100)
      }
    }

    // Adjust height on load
    iframe.addEventListener("load", adjustHeight)

    return () => {
      iframe?.removeEventListener("load", adjustHeight)
    }
  }, [])

  // Update srcDoc when htmlContent changes, this will trigger the 'load' event
  useEffect(() => {
    const iframe = iframeRef.current
    if (iframe && htmlContent) {
      // TODO: import styles from the editor's state
      const styledHtml = `
        <style>
          * { margin: 0; padding: 0; overflow: hidden; font-family: sans-serif; line-height: 1.4; }
          p { padding: 4px; }
          *:empty { display: none }
        </style>
        ${htmlContent}
      `
      iframe.srcdoc = styledHtml
    } else if (iframe && !htmlContent) {
      iframe.srcdoc = ""
      setIframeHeight("0px")
    }
  }, [htmlContent])

  if (!htmlContent) {
    return null
  }

  return (
    <iframe
      ref={iframeRef}
      style={{
        width: "100%",
        height: iframeHeight, // frame height is updated after the content is rendered
        border: "none",
        display: "block",
        overflow: "hidden",
      }}
      title="Rendered HTML Content"
      sandbox="allow-same-origin"
    />
  )
}
