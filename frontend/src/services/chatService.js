export async function streamChat({ message, historyId = null, onMessage, onError, onDone }) {
  try {
    const response = await fetch('http://localhost:8000/chat/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message, history_id: historyId }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        console.log('Stream complete');
        onDone?.();
        break;
      }

      const chunk = decoder.decode(value);
      
      // Split chunk into individual SSE messages
      const messages = chunk
        .split('\n\n')
        .filter(msg => msg.trim().startsWith('data: '));
      
      for (const msg of messages) {
        const jsonStr = msg.replace('data: ', '').trim();
        
        if (jsonStr === '[DONE]') {
          console.log('Received [DONE] message');
          onDone?.();
          continue;
        }

        try {
          // Clean up the JSON string before parsing
          const cleanJsonStr = jsonStr.replace(/^"/, '').replace(/"$/, '');
          const data = JSON.parse(cleanJsonStr);
          
          if (data.error) {
            console.error('Received error:', data.error);
            onError?.(data.error);
            continue;
          }
          
          onMessage?.(data);
        } catch (parseError) {
          console.error('Parse error:', parseError);
          console.error('Failed to parse:', jsonStr);
          // Don't throw error for individual message parse failures
          continue;
        }
      }
    }
  } catch (error) {
    console.error('Stream error:', error);
    onError?.(error.message);
  }
}