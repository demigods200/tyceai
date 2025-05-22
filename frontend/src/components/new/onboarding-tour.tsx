"use client"

import { useEffect, useMemo, useRef } from "react"
import Shepherd from "shepherd.js"

import "shepherd.js/dist/css/shepherd.css"

declare global {
  interface Window {
    generationPromise?: Promise<void>
  }
}

export function useOnboardingTour({ start }) {
  const steps = useMemo(
    () => [
      {
        id: "welcome",
        text: "Welcome to Tyce - the most powerful AI-native document editor.",
        buttons: [
          {
            text: "Next",
            action: function () {
              this.next()
            },
          },
        ],
      },
      {
        id: "compose",
        text: "Interact with Tyce AI by typing in chat.",
        attachTo: {
          element: "#compose-message",
          on: "top" as const,
        },
        when: {
          show: () => {
            const textarea = document.getElementById("compose-message-textarea") as HTMLTextAreaElement | null
            if (textarea) {
              textarea.value = "simplify step 2"
              // Trigger input event so React state updates
              const event = new Event("input", { bubbles: true })
              textarea.dispatchEvent(event)
            }
          },
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              this.next()
            },
          },
        ],
      },
      {
        id: "generate",
        text: "Tyce can edit your document when Generate is enabled.",
        attachTo: {
          element: "#generate-toggle",
          on: "left" as const,
        },
        when: {
          show: () => {
            const textarea = document.getElementById("compose-message-textarea") as HTMLTextAreaElement | null
            if (textarea) {
              textarea.value = "simplify step 2"
              // Trigger input event so React state updates
              const event = new Event("input", { bubbles: true })
              textarea.dispatchEvent(event)
            }

            const generateButton = document.getElementById("generate-toggle")
            if (generateButton) {
              generateButton.click()
            }
          },
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              window.onSendComposeMessage?.({
                message: "simplify step 2",
                mode: "edit",
                attachments: [],
              })
              this.next()
            },
          },
        ],
      },
      {
        id: "show-generation",
        text: "Edits are generated in chat.",
        attachTo: {
          element: "#chat-container",
          on: "left" as const,
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              const applyButton = document.getElementById("apply-edits-button")
              if (applyButton) {
                this.next()
              } else {
                // Optional: Give user feedback, e.g., shake the button
                const el = this.el?.querySelector(".shepherd-button")
                if (el) {
                  el.classList.add("animate-shake")
                  setTimeout(() => el.classList.remove("animate-shake"), 500)
                }
              }
            },
          },
        ],
      },
      {
        id: "show-apply-button",
        text: "Apply edits to the Editor.",
        attachTo: {
          element: "#apply-edits-button",
          on: "left" as const,
        },
        beforeShowPromise: () => {
          return new Promise<void>((resolve) => {
            const checkInterval = setInterval(() => {
              const applyButton = document.getElementById("apply-edits-button")
              if (applyButton) {
                // Scroll the button into view before resolving
                applyButton.scrollIntoView({ behavior: "smooth", block: "center" })
                clearInterval(checkInterval)
                // Give a short delay to allow scroll animation to finish
                setTimeout(resolve, 350)
              }
            }, 100)
          })
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              const applyButton = document.getElementById("apply-edits-button")
              if (applyButton) {
                applyButton.click()
              }
              this.next()
            },
          },
        ],
      },
      {
        id: "show-edit-block",
        text: "Accept or Reject edits.",
        attachTo: {
          element: "#accept-reject-edits-button",
          on: "bottom" as const,
        },
        beforeShowPromise: () => {
          return new Promise<void>((resolve) => {
            const checkInterval = setInterval(() => {
              const acceptRejectButton = document.getElementById("accept-reject-edits-button")
              if (acceptRejectButton) {
                clearInterval(checkInterval)
                resolve()
              }
            }, 100)
          })
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              const acceptAllButton = document.getElementById("accept-all-edits-button")
              if (acceptAllButton) {
                acceptAllButton.click()
              }
              this.next()
            },
          },
        ],
      },
      {
        id: "search",
        text: "Search for documents from your Files.",
        attachTo: {
          element: "#search-toggle",
          on: "left" as const,
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              this.next()
            },
          },
        ],
      },
      {
        id: "toggle-views",
        text: "Toggle between Chat, Editor, and split views.",
        attachTo: {
          element: "#display-switch",
          on: "left" as const,
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              this.next()
            },
          },
        ],
      },
      {
        id: "files",
        text: "Upload files to Search them and Add to Tyce's Context.",
        attachTo: {
          element: "#files-sidebar-item",
          on: "right" as const,
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              this.next()
            },
          },
        ],
      },
    ],
    [],
  )

  const tourOptions = useMemo(
    () => ({
      defaultStepOptions: {
        cancelIcon: { enabled: true },
        canClickTarget: false,
        // classes: "shepherd-theme-arrows",
        // scrollTo: { behavior: "smooth", block: "center" }
      },
      useModalOverlay: true,
    }),
    [],
  )

  useEffect(() => {
    if (!start) return

    const tour = new Shepherd.Tour(tourOptions)
    tour.addSteps(steps)
    tour.start()

    return () => {
      tour.cancel()
    }
  }, [start, steps, tourOptions])
}
