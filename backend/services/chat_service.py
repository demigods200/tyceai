from typing import AsyncGenerator
from openai import AsyncOpenAI
from config import settings
from prompts.chat_prompts import get_chat_prompt


class ChatService:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self.system_prompt = """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone.
        You can only ask 3 questions one after another. Don't ask for more information. Don't provider more information either, just focus on the questions. Here are 3 questions below:
        1. What type of contract you want to generate? Time & Material, Fixed Price or Staff Augmentation?
        2. What is the most relevant project that you want to include when generating this contract?
        1) Content Management System for public site - 12 week project with BMO Bank worth $250,000 with 27% margin
        2) Web App enhancements for credit card onboarding - 20 week project with Wells Fargo worth $475,000 with 30% margin
        3) Web App for wealth management - 24 week project with Morgan Stanley worth $675,000 with 31% margin
        3. Would you like to generate a contract or provide more information?"""

    async def generate_response(
        self, messages: list, chat_type: str = None
    ) -> AsyncGenerator[str, None]:
        system_prompt = self.system_prompt
        if chat_type:
            prompt = get_chat_prompt(chat_type)
            if prompt:
                # formatted_messages.append({"role": "assistant", "content": prompt})
                # TODO:
                pass
        formatted_messages = [{"role": "system", "content": system_prompt}]

        formatted_messages.extend(
            [{"role": msg.role, "content": msg.content} for msg in messages]
        )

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
