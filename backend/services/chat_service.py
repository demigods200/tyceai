from typing import AsyncGenerator
from openai import AsyncOpenAI
from config import settings
from prompts.chat_prompts import get_chat_prompt


class ChatService:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self.system_prompt = """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone.
        You can only ask 3 questions one after another. Don't ask for more information. Don't provider more information either, just focus on the questions. Here are 4 questions below (don't number the questions):
        1. Can you share who your client is and some details on the scope of the project?
        2. What type of contract would you want to generate? 1) Time & Material, 2) Fixed Price or 3) Staff Augmentation?
        3. What is the most relevant project that you want to include when generating this contract?
        1) Content Management System for public site - 12 week project with BMO Bank worth $250,000 with 27% margin
        2) Web App enhancements for credit card onboarding - 20 week project with Wells Fargo worth $475,000 with 30% margin
        3) Web App for wealth management - 24 week project with Morgan Stanley worth $675,000 with 31% margin
        4. Would you like to generate a contract or provide more information?
        
        When user gives an answer you could potentially confirm that you received the information and then ask the next question."""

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
