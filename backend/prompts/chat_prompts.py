# Define each prompt type separately for clarity
CONTRACT_PROMPT = """I'll help you create a contract for your project. Let's gather all the necessary information step by step. 

First, could you tell me what type of project this contract is for and provide a brief overview of its scope?

I'll guide you through important aspects like:
- Project scope and deliverables
- Timeline and milestones
- Payment terms and conditions
- Legal requirements and compliance"""

# Export all prompts in a structured dictionary
CHAT_PROMPTS = {
    'contract': CONTRACT_PROMPT
}

# Helper function to get specific prompt
def get_chat_prompt(prompt_type: str) -> str | None:
    return CHAT_PROMPTS.get(prompt_type) 