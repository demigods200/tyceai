import { useState } from "react"
import { useRouter } from "next/navigation"
import { uploadToKnowledgeBase } from "@/services/s3Service"
import { LoaderIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TyceFile } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

/**
 * @param {Object} param0
 * @param {{
      name: string,
      path: string
      uploadDate: string,
      size: number,
      isFolder: boolean,
   }} param0.templateFile
 */

export default function TemplateConfirmation({ templateFile }) {
  const router = useRouter()
  const [createMode, setCreateMode] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  return (
    <Dialog open={Boolean(templateFile)}>
      {createMode ? (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Opening {templateFile.name}</DialogTitle>
          </DialogHeader>
          <form
            id="copy"
            method="POST"
            onSubmit={async (e) => {
              e.preventDefault()
              const formData = new FormData(e.target)
              const name = formData.get("name")
              if (!name) {
                return
              }
              setIsLoading(true)
              const response = await apiClient.post("s3/copy", {
                from: templateFile.path,
                to: templateFile.path
                  .split("/")
                  .slice(0, -1)
                  .concat(name + "." + TyceFile.Document)
                  .join("/"),
              })
              router.push(
                `/editor?documentUrl=${encodeURIComponent(response.data)}&chat=false`,
              )
              setIsLoading(false)
            }}
            className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Document Name</Label>
              <Input id="name" name="name" type="text" required />
            </div>
          </form>
          <DialogFooter className="mt-4">
            <Button onClick={() => setCreateMode(false)}>Back</Button>
            <Button type="submit" form="copy" className="bg-primary" disabled={isLoading}>
              {isLoading && <LoaderIcon className="animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Opening {templateFile.name}</DialogTitle>
          </DialogHeader>
          Do you want to open the template or create document from it?
          <DialogFooter className="mt-4">
            <Button
              onClick={() => {
                router.push(`/editor?documentUrl=${encodeURIComponent(templateFile.path)}&chat=false`)
              }}>
              Edit Template
            </Button>
            <Button onClick={() => setCreateMode(true)}>Create Document</Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}
