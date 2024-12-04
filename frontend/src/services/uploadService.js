export const S3Folder = {
  CHAT_UPLOADS: "chat-uploads",
  KNOWLEDGE_BASE_UPLOADS: "knowledge-base-uploads",
  PROFILE_PICTURES: "profile-pictures",
  TEMPLATES: "templates",
  TEMPORARY: "temp",
}

// Low-level S3 operations
export async function getPresignedUrls(files) {
  const params = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file_paths: files.map((file) => file.name),
      content_types: files.map((file) => file.type),
    }),
  }

  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/s3/get-upload-url`, params)

  if (!response.ok) {
    throw new Error("Failed to get presigned URLs")
  }

  return response.json()
}

export async function uploadToPresignedUrl(presignedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 100
        onProgress?.(percentComplete)
      }
    })

    xhr.addEventListener("load", () => {
      if (xhr.status === 200) {
        resolve()
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`))
      }
    })

    xhr.addEventListener("error", () => {
      reject(new Error("Upload failed"))
    })

    xhr.open("PUT", presignedUrl)
    xhr.setRequestHeader("Content-Type", file.type)
    xhr.send(file)
  })
}

// High-level S3 operations
export async function uploadFilesToS3(files, onProgress, onComplete, onError) {
  try {
    const { urls } = await getPresignedUrls(files)
    console.log("urls: ", urls)

    const uploadPromises = files.map(async (file, index) => {
      const { presigned_url } = urls[index]
      console.log("presigned_url: ", presigned_url)
      await uploadToPresignedUrl(presigned_url, file, (progress) => onProgress?.(file.name, progress))

      onComplete?.(file.name, file.size)
    })

    await Promise.all(uploadPromises)
  } catch (error) {
    console.error("Upload error:", error)
    onError?.(error) // Call the error callback
    throw error // Re-throw to let the component handle the error
  }
}
