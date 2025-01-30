export async function callSearchKnowledgeBase({ query_text, n_documents }) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/knowledge-base-document/search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query_text, n_documents }),
    })

    if (!response.ok) {
      throw new Error(`Failed to call search_knowledge_base: ${response.status}`)
    }

    const data = await response.json()
    return data
  } catch (error) {
    console.error("Error calling search_knowledge_base:", error)
    throw error
  }
}
