import { getDownloadUrl } from "@/services/allServices"
import { useQuery } from "@tanstack/react-query"

import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"

export default function PdfPreview({ url, setUrl }: { url: string; setUrl: (url?: string) => void }) {
  const { data } = useQuery({
    queryKey: ["preview", url],
    queryFn: () => getDownloadUrl(url, true),
    enabled: Boolean(url),
  })

  if (!url) {
    return null
  }

  return (
    <Dialog open={Boolean(url)} onOpenChange={() => setUrl()}>
      <DialogContent
        className="min-w-[90%] min-h-[90%] grid-rows-[auto_1fr_auto]"
        aria-describedby={`file preview of ${url}`}>
        <DialogHeader>
          <DialogTitle>{url.split("/").at(-1)}</DialogTitle>
        </DialogHeader>
        <iframe
          className="w-full min-h-[100%]"
          src={data?.url}
          title={`Preview: ${url.split("/").at(-1)}`}
          aria-label={`File preview of ${url}`}>
          Document could not be loaded
        </iframe>
        <DialogFooter>
          <DialogClose asChild>
            <Button>Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
