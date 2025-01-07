export async function streamChat({ messages, onMessage, onError, onDone }) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages,
      }),
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()

    while (true) {
      const { done, value } = await reader.read()

      if (done) {
        onDone?.()
        break
      }

      const chunk = decoder.decode(value)

      // Split chunk into individual SSE messages
      const messages = chunk.split("\n\n").filter((msg) => msg.trim().startsWith("data: "))

      for (const msg of messages) {
        const jsonStr = msg.replace("data: ", "").trim()

        if (jsonStr === "[DONE]") {
          onDone?.()
          continue
        }

        try {
          // Clean up the JSON string before parsing
          const cleanJsonStr = jsonStr.replace(/^"/, "").replace(/"$/, "")
          const data = JSON.parse(cleanJsonStr)

          if (data.error) {
            console.error("Received error:", data.error)
            onError?.(data.error)
            continue
          }

          onMessage?.(data)
        } catch (parseError) {
          console.error("Parse error:", parseError)
          console.error("Failed to parse:", jsonStr)
          // Don't throw error for individual message parse failures
          continue
        }
      }
    }
  } catch (error) {
    console.error("Stream error:", error)
    onError?.(error.message)
  }
}

export async function callGenerateQuestions({ template_url, messages }) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat/generate-questions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_url,
        messages,
      }),
    })

    if (!response.ok) {
      throw new Error(`Failed to call generate_questions: ${response.status}`)
    }

    const data = await response.json()
    return data // Should be of format { questions: [ {"question": "<text>"}] }
  } catch (error) {
    console.error("Error calling generate_questions:", error)
    throw error
  }
}
