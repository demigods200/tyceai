from typing import AsyncGenerator
from openai import AsyncOpenAI
from config import settings


class ChatService:
    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self.general_system_prompt = """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone."""
        self.contract_system_prompt = """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone.
        You can only ask 4 questions one after another. Don't ask for more information. Don't provide more information either, just focus on the questions. Here are 4 questions below (don't number the questions):
        1. Can you share who your client is and some details on the scope of the project?
2. What type of contract you want to generate? Time & Material, Fixed Price or Staff Augmentation?

3. {
    "text": "I found 3 most relevant projects. What is the most relevant project that you want to include when generating this contract?",
    "type": "ProjectCard",
    "props": [
        {
            "name": "Content Management System",
            "description": "Public site CMS development",
            "amount": 250000,
            "duration": 12,
            "margin": 27,
            "companyName": "BMO Bank"
        },
        {
            "name": "Credit Card Onboarding Enhancement",
            "description": "Web App enhancements for credit card onboarding system",
            "amount": 475000,
            "duration": 20,
            "margin": 30,
            "companyName": "Wells Fargo"
        },
        {
            "name": "Wealth Management Platform",
            "description": "Web App for wealth management services",
            "amount": 675000,
            "duration": 24,
            "margin": 31,
            "companyName": "Morgan Stanley"
        }
    ]
}

4. Would you like to generate a contract or provide more information?

Note that for question 3, only return the JSON object that's specified above, don't include any other text in your response at all!
When user gives an answer you could potentially confirm that you received the information and then ask the next question.
"""

    async def generate_response(
        self, messages: list, chat_type: str = None
    ) -> AsyncGenerator[str, None]:
        
        # TODO: generalize to chat_types
        system_prompt = self.contract_system_prompt  # if chat_type else self.general_system_prompt 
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
