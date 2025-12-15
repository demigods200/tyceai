import { readdir } from "fs/promises"
import fs from "node:fs"
import https from "node:https"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { join } from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const downloadsDirDefault = path.join(__dirname, "../data/test-files/downloads ")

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

/**
 * Download file from URL
 * @param url - URL to download from
 * @param downloadDir - Optional directory to save file (defaults to ./downloads)
 * @returns Path to downloaded file
 */
export async function downloadFile(url: string, downloadDir?: string): Promise<string> {
  const fileName = url.split("/").pop() || "downloaded_file"
  const filePath = path.join(downloadDir || downloadsDirDefault, fileName)

  // Create downloads directory if it doesn't exist
  if (!fs.existsSync(downloadsDirDefault)) {
    fs.mkdirSync(downloadsDirDefault, { recursive: true })
  }

  // Download file from URL
  console.log(`Downloading file from: ${url}`)
  await new Promise<void>((resolve, reject) => {
    const file = fs.createWriteStream(filePath)
    https
      .get(url, (response) => {
        response.pipe(file)
        file.on("finish", () => {
          file.close()
          resolve()
        })
      })
      .on("error", (err) => {
        fs.unlink(filePath, () => {}) // Delete the file if error
        reject(err)
      })
  })
  console.log(`File downloaded successfully to: ${filePath}`)
  return filePath
}

/**
 * Remove directory with all its files and nested folders
 * @param dirPath - Path to directory to remove
 */
export async function removeDirectory(dirPath: string): Promise<void> {
  if (!fs.existsSync(dirPath)) {
    console.log(`Directory does not exist: ${dirPath}`)
    return
  }

  const files = await readdir(dirPath, { withFileTypes: true })

  for (const file of files) {
    const fullPath = path.join(dirPath, file.name)

    if (file.isDirectory()) {
      await removeDirectory(fullPath) // Recursively remove subdirectories
    } else {
      fs.unlinkSync(fullPath) // Remove file
    }
  }

  // Remove the directory itself
  fs.rmdirSync(dirPath)
  console.log(`Directory removed successfully: ${dirPath}`)
}

/**
 * Remove download directory
 * @param downloadDir - Optional path to download directory
 */
export async function removeDownloadDir(downloadDir?: string): Promise<void> {
  const finalDownloadDir = downloadDir || downloadsDirDefault
  await removeDirectory(finalDownloadDir)
}
