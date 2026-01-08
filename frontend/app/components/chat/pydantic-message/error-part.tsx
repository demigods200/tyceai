import { ModelProviderError, PaymentError } from "@/errors/chat-errors"
import { useNavigate } from "react-router"

import { Button } from "@/components/ui/button"
import type { ErrorPart } from "./types"

export default function ErrorPart({ content }: ErrorPart) {
  const navigate = useNavigate()
  const isPaymentError = content instanceof PaymentError
  const isModelProviderError = content instanceof ModelProviderError

  return (
    <div data-testid="error-message" className="flex flex-col gap-2 items-end my-2">
      {isPaymentError ? (
        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 max-w-xs w-full ml-auto">
          <p className="text-sm text-red-700 text-center">
            You&apos;ve run out of credits. Please purchase more to continue.
          </p>
          <Button
            variant="outline"
            className="bg-transparent border-red-700 text-red-700 font-medium hover:bg-red-700 hover:text-white w-full"
            onClick={() => navigate("/profile")}>
            Buy Credits
          </Button>
        </div>
      ) : isModelProviderError ? (
        <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-orange-50 border border-orange-200 max-w-xs w-full ml-auto">
          <p className="text-sm text-orange-700 text-center font-medium">{content.message}</p>
        </div>
      ) : content.message ? (
        <div className="w-full p-4 mt-1 rounded-2xl bg-red-100 border border-red-200 text-red-700 text-sm max-w-xs ml-auto">
          {content.message}
        </div>
      ) : null}
    </div>
  )
}
