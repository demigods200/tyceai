import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"

export default function DeleteConfirmation({
  paths,
  children,
  handleDelete,
}: {
  paths: string[]
  children: React.ReactNode
  handleDelete: (paths: string[]) => Promise<void>
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent aria-describedby="Confirm Delete Operations" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Delete Confirmation</DialogTitle>
        </DialogHeader>

        {paths.length === 1 ? (
          <div className="gap-2 px-4">
            Are you sure you want to delete <b>{paths[0].split("/").slice(1).join("/")}</b>?
          </div>
        ) : (
          <div className="grid gap-2 px-4">
            Are you sure you want to delete following files:
            <ul className="list-disc list-inside">
              {paths.map((path) => (
                <li key={path}>{path.split("/").slice(1).join("/")}</li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary" onClick={() => handleDelete(paths)}>
              Delete
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
