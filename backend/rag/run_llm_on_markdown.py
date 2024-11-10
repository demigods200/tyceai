from anthropic import Anthropic
import os
from dotenv import load_dotenv
from typing import Optional
import argparse
from pathlib import Path

load_dotenv()

def process_with_claude(markdown_content: str, prompt_type: str) -> Optional[str]:
    anthropic = Anthropic(api_key=os.getenv('ANTHROPIC_API_KEY'))
    
    prompt = '"""\n' + markdown_content + '\n"""\n'
    summary_prompt = "summarize the file above which is in github flavoured markdown format. Give an executive summary first, and the brief summary of each section, if there is a table in the section, summarize the table too. When giving a summary include key hightlights and most important details."
    repeat_prompt = "repeat the file above which is in github flavoured markdown format. By repeating, I mean output the same content as in the triple quotes that I provided above. Do not add any other text or comments, output same characters and words as in the triple quotes."
    prompt += summary_prompt if prompt_type == "summary" else repeat_prompt
    
    try:
        message = anthropic.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=8192,  # max output tokens
            temperature=0.7,
            system="You are a helpful assistant that processes markdown documents.",
            messages=[{
                "role": "user",
                "content": prompt
            }]
        )
        
        return message.content
        
    except Exception as e:
        print(f"Error processing with Claude: {str(e)}")
        return None


def read_markdown_file(file_path: str) -> Optional[str]:
    """Read content from a markdown file"""
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            return f.read()
    except Exception as e:
        print(f"Error reading markdown file: {str(e)}")
        return None


def save_output(output: str, input_path: Path, output_filename: str) -> str:
    """Save Claude's output to a file"""
    output_path = input_path.parent / output_filename
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(output)
    return str(output_path)


def main() -> None:
    parser = argparse.ArgumentParser(description='Process markdown files with Claude AI')
    parser.add_argument('input_path', help='Path to the input markdown file')
    parser.add_argument("--prompt-type", help="Type of prompt to use", choices=["recitation", "summary"],
                        default="summary")
    args = parser.parse_args()

    input_path = Path(args.input_path)
    if not input_path.exists():
        print(f"Input file not found: {input_path}")
        return

    markdown_content = read_markdown_file(str(input_path))
    if markdown_content:
        response = process_with_claude(markdown_content, args.prompt_type)
        if response:
            output_path = save_output(response[0].text, input_path, f"{input_path.stem}_{args.prompt_type}.md")
            print(f"Summary saved to: {output_path}")
        else:
            print("Failed to process with Claude")

if __name__ == "__main__":
    main()
    """
    python run_llm_on_markdown.py projects/cibc_digital_pods/template.md --prompt-type repeat
    """