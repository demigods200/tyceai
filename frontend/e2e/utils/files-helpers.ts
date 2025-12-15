import { readdir } from "fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { join } from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export async function getFilesInDirectory(dirPath: string): Promise<string[]> {
  try {
    const files = await readdir(dirPath, { withFileTypes: true })

    return files.filter((item) => item.isFile()).map((file) => file.name) // includes extension
  } catch (error) {
    console.error("Error reading directory:", error)
    return []
  }
}

export async function getFilesPathInDirectory(dirPath: string): Promise<string[]> {
  const result: string[] = []

  async function traverse(currentPath: string) {
    const entries = await readdir(currentPath, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = join(currentPath, entry.name)

      if (entry.isDirectory()) {
        await traverse(fullPath) // Recursively read subfolders
      } else if (entry.isFile()) {
        result.push(fullPath) // Add full file path
      }
    }
  }

  await traverse(dirPath)
  return result
}
