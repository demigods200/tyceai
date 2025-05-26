"use client"

import { useEffect, useMemo } from "react"
import Shepherd from "shepherd.js"

import "shepherd.js/dist/css/shepherd.css"
import "./shepherd-custom.css"

declare global {
  interface Window {
    generationPromise?: Promise<void>
    shepherdTour?: Shepherd.Tour
  }
}

const ONBOARDING_STORAGE_KEY = "onboarding"

export function useOnboardingTour() {
  const steps = useMemo(
    () => [
      {
        id: "welcome",
        classes: "shepherd-theme-tyce shepherd-welcome-step",
        title: "Welcome to Tyce!",
        text: `
          <div class="welcome-features">
            <div class="feature-item">
              <span class="checkmark">✓</span>
              <span><strong>AI Generate</strong> new word documents</span>
            </div>
            <div class="feature-item">
              <span class="checkmark">✓</span>
              <span><strong>AI Search</strong> your documents</span>
            </div>
            <div class="feature-item">
              <span class="checkmark">✓</span>
              <span><strong>AI Review</strong> and smart edits</span>
            </div>
            <span class="getting-started-link">Here are a few tips to get started quickly.</span>
          </div>
        `,
        buttons: [
          {
            text: "Get started",
            action: function () {
              this.next()
            },
            classes: "shepherd-button-primary",
          },
        ],
      },
      {
        id: "compose",
        text: "Interact with Tyce AI by typing in the Chat.",
        attachTo: {
          element: "#compose-message",
          on: "left" as const,
        },
        when: {
          show: () => {
            const textarea = document.getElementById("compose-message-textarea") as HTMLTextAreaElement | null
            if (textarea) {
              textarea.value = "Simplify step #2"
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
        text: "Edits are generated in chat. Select Apply to apply edits to the Editor.",
        attachTo: {
          element: "#chat-container",
          on: "left" as const,
        },
        when: {
          show: function () {
            // Disable the Next button and show a loading state until the Apply button appears
            const nextBtn = this.el?.querySelector(".shepherd-button") as HTMLButtonElement | null
            if (nextBtn) {
              nextBtn.setAttribute("disabled", "true")
              nextBtn.classList.add("opacity-50", "cursor-not-allowed")
              nextBtn.textContent = "Generating..."
            }

            const step = this as Shepherd.Step & {
              _applyPoll?: ReturnType<typeof setInterval>
              _scrollPoll?: ReturnType<typeof setInterval>
            }

            // Auto-scroll the chat during generation
            const scrollToBottom = () => {
              // Find the chat scroll container - it's inside the ScrollArea component
              const chatContainer = document.querySelector("#chat-container [data-radix-scroll-area-viewport]")
              if (chatContainer) {
                chatContainer.scrollTop = chatContainer.scrollHeight
              }
            }

            // Start auto-scrolling immediately and continue every 500ms
            scrollToBottom()
            step._scrollPoll = setInterval(scrollToBottom, 500)

            // Poll for the Apply button and enable Next once it exists
            step._applyPoll = setInterval(() => {
              // Continue scrolling during generation
              scrollToBottom()

              const applyButton = document.getElementById("apply-edits-button")
              if (applyButton && nextBtn && step._applyPoll) {
                clearInterval(step._applyPoll)
                // Stop auto-scrolling when generation is complete
                if (step._scrollPoll) {
                  clearInterval(step._scrollPoll)
                }
                nextBtn.removeAttribute("disabled")
                nextBtn.classList.remove("opacity-50", "cursor-not-allowed")
                nextBtn.textContent = "Next"
              }
            }, 300)
          },
          hide: function () {
            const step = this as Shepherd.Step & {
              _applyPoll?: ReturnType<typeof setInterval>
              _scrollPoll?: ReturnType<typeof setInterval>
            }
            if (step._applyPoll) {
              clearInterval(step._applyPoll)
            }
            if (step._scrollPoll) {
              clearInterval(step._scrollPoll)
            }
          },
        },
        buttons: [
          {
            text: "Next",
            action: function () {
              const applyButton = document.getElementById("apply-edits-button")
              if (applyButton) {
                applyButton.click()
                this.next()
              } else {
                console.error("Apply button not found")
              }
            },
          },
        ],
      },
      {
        id: "show-edit-block",
        text: "Accept or Reject edits.",
        attachTo: {
          element: "#accept-reject-edits-button",
          on: "right" as const,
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
        text: "Search for relevant information from your Files.",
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
        id: "switch-views",
        text: "Switch between Chat, Editor, and split views.",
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
        text: "Upload files to Search and Generate new documents with context from your Files.",
        attachTo: {
          element: "#files-sidebar-item",
          on: "right" as const,
        },
        buttons: [
          {
            text: "Complete Tour",
            action: function () {
              localStorage.removeItem(ONBOARDING_STORAGE_KEY)
              this.complete()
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
        classes: "shepherd-theme-tyce",
      },
      useModalOverlay: true,
    }),
    [],
  )

  useEffect(() => {
    const shouldStartOnboarding = localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true"

    // Don't start if onboarding not needed or tour already exists and is active
    if (!shouldStartOnboarding || (window.shepherdTour && window.shepherdTour.isActive())) {
      return
    }

    // Clean up any existing tour first
    if (window.shepherdTour) {
      window.shepherdTour.cancel()
    }

    // Create new tour and store it globally
    const tour = new Shepherd.Tour(tourOptions)
    window.shepherdTour = tour
    tour.addSteps(steps)

    // Add step counter in "X of Y" format
    tour.on("show", (event) => {
      const currentStep = event.step
      const currentStepIndex = tour.steps.indexOf(currentStep)
      // Do not count the first Get Started step
      const totalSteps = tour.steps.length - 1
      const stepCounter = currentStepIndex > 0 ? `${currentStepIndex} of ${totalSteps}` : ""

      setTimeout(() => {
        const footer = currentStep.el?.querySelector(".shepherd-footer")
        if (footer && !footer.querySelector(".shepherd-step-counter")) {
          const counterEl = document.createElement("div")
          counterEl.className = "shepherd-step-counter"
          counterEl.textContent = stepCounter
          footer.insertBefore(counterEl, footer.firstChild)
        }
      }, 0)
    })

    tour.on("cancel", () => {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      window.shepherdTour = undefined
    })

    tour.on("complete", () => {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      window.shepherdTour = undefined
    })

    tour.start()
  }, [steps, tourOptions])
}
