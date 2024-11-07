from typing import AsyncGenerator
from openai import AsyncOpenAI
from config import settings
from prompts.chat_prompts import get_chat_prompt

class ChatService:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self.system_prompt = """You are an AI sales assistant helping users with their sales documents. 
        You provide clear, professional, and helpful responses while maintaining a friendly tone."""

    async def generate_response(
        self, 
        messages: list,
        chat_type: str = None
    ) -> AsyncGenerator[str, None]:
        # Format messages for OpenAI
        formatted_messages = [{"role": "system", "content": self.system_prompt}]
        
        # Add initial assistant message for specific chat types
        if chat_type:
            prompt = get_chat_prompt(chat_type)
            if prompt:
                formatted_messages.append({
                    "role": "assistant",
                    "content": prompt
                })

        formatted_messages.extend([
            {"role": msg.role, "content": msg.content}
            for msg in messages
        ])

        try:
            response = await self.client.chat.completions.create(
                model="gpt-4o-mini",
                messages=formatted_messages,
                stream=True,
                temperature=0.7,
            )

            async for chunk in response:
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        except Exception as e:
            print(f"Error generating response: {str(e)}")
            raise Exception(f"OpenAI API error: {str(e)}")