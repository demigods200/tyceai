import subprocess
from pathlib import Path
import argparse

class DocumentConverter:
    @staticmethod
    def docx_to_markdown(input_path: str | Path, output_dir: str | Path = None) -> str:
        """
        Convert DOCX file to Markdown using Pandoc
        
        Args:
            input_path (str | Path): Path to the input DOCX file
            output_dir (str | Path, optional): Directory to save the markdown file. 
                                             If None, saves in the same directory as input
            
        Returns:
            str: Path to the generated markdown file
        """
        input_path = Path(input_path)
        
        if not input_path.exists():
            raise FileNotFoundError(f"Input file not found: {input_path}")
            
        if not output_dir:
            output_dir = input_path.parent
        else:
            output_dir = Path(output_dir)
            output_dir.mkdir(parents=True, exist_ok=True)
            
        # Create output filename with .md extension
        output_path = output_dir / f"{input_path.stem}.md"
        
        try:
            command = [
                'pandoc',
                str(input_path),
                '--from', 'docx',
                '--to', 'gfm',  # Using GitHub-Flavored Markdown
                '--standalone',
                '--wrap=none',  # Prevents line wrapping
                '--extract-media', str(output_dir),
                '--columns=100',  # Helps with table formatting
                '--markdown-headings=atx',
                '--strip-comments',              # Remove HTML comments
                '--verbose',
                '-o', str(output_path)
            ]
            
            # Execute pandoc
            result = subprocess.run(
                command,
                capture_output=True,
                text=True
            )
            
            if result.returncode != 0:
                raise Exception(f"Pandoc conversion failed: {result.stderr}")
            
            print(f"Successfully converted {input_path} to {output_path}")
            return str(output_path)
                
        except Exception as e:
            raise Exception(f"Document conversion failed: {str(e)}")

def main():
    parser = argparse.ArgumentParser(description='Convert DOCX files to Markdown using Pandoc')
    parser.add_argument('input_path', help='Path to the input DOCX file')
    parser.add_argument('--output-dir', help='Directory to save the markdown file (optional)')
    
    args = parser.parse_args()
    
    try:
        converter = DocumentConverter()
        output_path = converter.docx_to_markdown(args.input_path, args.output_dir)
        print(f"Markdown file saved at: {output_path}")
    except Exception as e:
        print(f"Error: {str(e)}")
        exit(1)

if __name__ == "__main__":
    main()
    """
    python docx_to_markdown.py projects/cibc_digital_pods/template.docx --output-dir projects/cibc_digital_pods
    """