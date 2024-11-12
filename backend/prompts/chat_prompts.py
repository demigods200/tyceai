# Define each prompt type separately for clarity
CONTRACT_PROMPT = """You can only ask 3 questions one after another. Don't ask for more information. Don't provider more information either, just focus on the questions. Here are 3 questions below:
1. What type of contract you want to generate? Time & Material, Fixed Price or Staff Augmentation?
2. What is the most relevant project that you want to include when generating this contract?
1) Content Management System for public site - 12 week project with BMO Bank worth $250,000 with 27% margin
2) Web App enhancements for credit card onboarding - 20 week project with Wells Fargo worth $475,000 with 30% margin
3) Web App for wealth management - 24 week project with Morgan Stanley worth $675,000 with 31% margin
3. Would you like to generate a contract or provide more information?
"""

# Export all prompts in a structured dictionary
CHAT_PROMPTS = {"contract": CONTRACT_PROMPT}


# Helper function to get specific prompt
def get_chat_prompt(prompt_type: str) -> str | None:
    return CHAT_PROMPTS.get(prompt_type)
