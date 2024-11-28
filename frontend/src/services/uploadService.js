export const S3Folder = {
  CHAT_UPLOADS: 'chat-uploads',
  KNOWLEDGE_BASE_UPLOADS: 'knowledge-base-uploads',
  PROFILE_PICTURES: 'profile-pictures',
  TEMPLATES: 'templates',
  TEMPORARY: 'temp',
};

export async function getPresignedUrls(files, folderType) {
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/upload/presigned-url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      file_names: files.map(file => file.name),
      content_types: files.map(file => file.type),
      folder_type: folderType,
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to get presigned URLs');
  }

  return response.json();
}

export async function uploadFileToS3(presignedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 100;
        onProgress(percentComplete);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'));
    });

    xhr.open('PUT', presignedUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.send(file);
  });
} 