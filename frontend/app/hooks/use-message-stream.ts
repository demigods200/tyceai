import { useEffect, useRef } from "react"

import type { CommonProps } from "@/components/chat/pydantic-message/types"

type Props = {
  onStreamStart?: () => void
  onStream?: () => void
  onStreamEnd?: () => void
  content?: any
  args?: any
} & CommonProps

export default function useMessageStream(props: Props) {
  const streamStarted = useRef(false)

  useEffect(() => {
    if (!props.isLoading && !props.isLast) {
      if (streamStarted.current) {
        streamStarted.current = false
        props.onStreamEnd?.()
      }
    } else if (!streamStarted.current) {
      streamStarted.current = true
      props.onStreamStart?.()
    } else {
      props.onStream?.()
    }
  }, [props.isLast, props.isLoading, props.args, props.content])
}
