import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router"
import Shepherd, { type Step, type StepOptions, type Tour } from "shepherd.js"

import "shepherd.js/dist/css/shepherd.css"
import "./onboarding-custom.css"

import { useIsMobile } from "@/hooks/use-mobile"

import apiClient from "@/lib/ky"

declare global {
  interface Window {
    generationPromise?: Promise<void>
    shepherdTour?: Tour
  }
}

const ONBOARDING_STORAGE_KEY = "onboarding"
const ONBOARDING_DOCUMENT_NAME = "Get Started.tc"

export function useOnboardingTour() {
  const navigate = useNavigate()
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const currentDocumentId = searchParams.get("documentId")
  const isMobile = useIsMobile()
  const [isLoadingOnboardingDoc, setIsLoadingOnboardingDoc] = useState(false)
  const [shouldStartOnboarding, setShouldStartOnboarding] = useState(false)

  // make sure it runs on client side
  useEffect(() => {
    const isOnboarding = localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true"
    setShouldStartOnboarding(isOnboarding)
  }, [])

  useEffect(() => {
    if (!shouldStartOnboarding || isMobile || currentDocumentId) return

    const findAndNavigateToOnboardingDoc = async () => {
      setIsLoadingOnboardingDoc(true)

      // Wait for backend to create the onboarding document
      await new Promise((resolve) => setTimeout(resolve, 3000))

      try {
        const response = await apiClient
          .get("kb-document/list", {
            searchParams: {
              sort_by: "created_at",
              order: "asc",
              limit: 100,
              include_folders: false,
            },
            timeout: 7000, // in milliseconds
          })
          .json<{ documents: Array<{ id: string; file_name: string; virtual_path: string }> }>()

        const onboardingDoc = response.documents.find((doc) => doc.virtual_path.endsWith(ONBOARDING_DOCUMENT_NAME))

        if (onboardingDoc) {
          const params = new URLSearchParams(searchParams)
          params.set("documentId", onboardingDoc.id)
          params.set("mode", "both")
          navigate(`/workspace?${params.toString()}`, { replace: true })
        } else {
          console.error("Failed to find onboarding document!")
          localStorage.removeItem(ONBOARDING_STORAGE_KEY)
          setShouldStartOnboarding(false)
          navigate("/workspace?mode=both", { replace: true })
        }
      } catch (error) {
        console.error("Error to find onboarding document:", error)
        localStorage.removeItem(ONBOARDING_STORAGE_KEY)
        setShouldStartOnboarding(false)
        navigate("/workspace?mode=both", { replace: true })
      } finally {
        setIsLoadingOnboardingDoc(false)
      }
    }

    findAndNavigateToOnboardingDoc()
  }, [shouldStartOnboarding, isMobile, currentDocumentId, navigate, searchParams])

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
              <span><strong>Generate</strong> new word documents</span>
            </div>
            <div class="feature-item">
              <span class="checkmark">✓</span>
              <span><strong>Search</strong> your documents</span>
            </div>
            <div class="feature-item">
              <span class="checkmark">✓</span>
              <span><strong>Review</strong> and smart edit</span>
            </div>
            <span class="getting-started-link">Here are a few tips to get started quickly.</span>
          </div>
        `,
        cancelIcon: { enabled: false },
        buttons: [
          {
            text: "Get started",
            action: function (this: Tour) {
              this?.next()
            },
            classes: "shepherd-button-primary",
          },
        ],
      },
      {
        id: "generate",
        text: "Tyce can edit your document when Generate is enabled.",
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
            const generateButton = document.getElementById("generate-toggle")
            if (generateButton) {
              generateButton.click()
            }
          },
        },
        buttons: [
          {
            text: "Next",
            action: function (this: Tour) {
              window.onSendComposeMessage?.({
                message: "simplify step 2",
                tools: ["edit"],
                mode: "manual",
                attachments: [],
                searchPaths: [],
              })
              this?.next()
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
          show: function (this: Step) {
            // Disable the Next button and show a loading state until the Apply button appears
            const nextBtn = this.el?.querySelector(".shepherd-button") as HTMLButtonElement | null
            if (nextBtn) {
              nextBtn.setAttribute("disabled", "true")
              nextBtn.classList.add("opacity-50", "cursor-not-allowed")
              nextBtn.textContent = "Generating..."
            }

            const step = this as Step & {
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
            const step = this as Step & {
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
            action: function (this: Tour) {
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
        text: "Review edits by Accepting or Rejecting them.",
        attachTo: {
          element: "#tiptap-editor",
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
            action: function (this: Tour) {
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
        text: "Search for information in your Documents.",
        attachTo: {
          element: "#search-toggle",
          on: "left" as const,
        },
        buttons: [
          {
            text: "Next",
            action: function (this: Tour) {
              this.next()
            },
          },
        ],
      },
      {
        id: "documents",
        text: "Upload files to Documents to use them for Search and Generation of new documents.",
        attachTo: {
          element: "#documents-sidebar-item",
          on: "right" as const,
        },
        buttons: [
          {
            text: "Complete",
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
    if (isMobile) {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      window.shepherdTour?.cancel()
    }
  }, [isMobile])

  useEffect(() => {
    if (
      !shouldStartOnboarding ||
      isMobile ||
      (window.shepherdTour && window.shepherdTour.isActive()) ||
      isLoadingOnboardingDoc ||
      !currentDocumentId
    ) {
      return
    }

    // Clean up any existing tour first
    if (window.shepherdTour) {
      window.shepherdTour.cancel()
    }

    // Create new tour and store it globally
    const tour = new Shepherd.Tour(tourOptions)
    window.shepherdTour = tour
    tour.addSteps(steps as StepOptions[])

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
      setShouldStartOnboarding(false)
      window.shepherdTour = undefined
    })

    tour.on("complete", () => {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY)
      setShouldStartOnboarding(false)
      window.shepherdTour = undefined
    })

    tour.start()
  }, [steps, tourOptions, shouldStartOnboarding, isMobile, isLoadingOnboardingDoc, currentDocumentId])

  // Return loading state for workspace to handle
  return {
    isSettingUpOnboarding: shouldStartOnboarding && !isMobile && isLoadingOnboardingDoc && !currentDocumentId,
  }
}
