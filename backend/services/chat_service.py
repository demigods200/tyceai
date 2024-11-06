from typing import AsyncGenerator
from openai import AsyncOpenAI
from config import settings


class ChatService:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self.system_prompt = """You are an AI sales assistant helping users with their sales documents. 
        You provide clear, professional, and helpful responses while maintaining a friendly tone."""

    async def generate_response(
        self, 
        message: str, 
        history: list
    ) -> AsyncGenerator[str, None]:
        # Format messages for OpenAI
        messages = [{"role": "system", "content": self.system_prompt}]
        messages.extend([
            {"role": msg.role, "content": msg.content}
            for msg in history
        ])
        messages.append({"role": "user", "content": message})

        try:
            response = await self.client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                stream=True,
                temperature=0.7,
            )

            async for chunk in response:
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        except Exception as e:
            print(f"Error generating response: {str(e)}")
            raise Exception(f"OpenAI API error: {str(e)}")