import { useState } from "react"
import useUser from "@/hooks/use-user"
import { getOrganizationUsers } from "@/services/allServices"
import type { DialogProps } from "@radix-ui/react-dialog"
import { IconLoader2 } from "@tabler/icons-react"
import { useQuery } from "@tanstack/react-query"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"

interface ManageAccessDialogProps {
  children: React.ReactNode
  onPopoverClose: () => void
  path: string[]
  filePath?: string
}

// Generate initials from name
const getInitials = (name: string | null): string => {
  if (!name) return ""
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default function ManageAccessDialog({
  children,
  onPopoverClose,
  path,
  filePath,
  ...props
}: ManageAccessDialogProps & DialogProps) {
  const [open, setOpen] = useState(false)
  const user = useUser()

  const isPersonalDirectory = filePath
    ? filePath.startsWith("documents/") || filePath.startsWith("documents")
    : path[0] === "documents"

  const { data, isLoading, error } = useQuery({
    queryKey: ["organization-users"],
    queryFn: getOrganizationUsers,
    enabled: open && !isPersonalDirectory,
  })

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      onPopoverClose()
    }
    props.onOpenChange?.(newOpen)
  }

  const users =
    isPersonalDirectory && user
      ? [
          {
            id: user.id,
            name: user.user_metadata?.name || null,
            email: user.email || "",
          },
        ]
      : data?.users || []

  // For personal directories, we need to wait for user data to load
  const isLoadingPersonalUser = isPersonalDirectory && !user

  return (
    <Dialog {...props} open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        aria-describedby=""
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Access</DialogTitle>
          <DialogDescription className="sr-only">Manage file access for users</DialogDescription>
        </DialogHeader>

        <div className="px-4 min-h-[200px]">
          {isLoading || isLoadingPersonalUser ? (
            <div className="flex items-center justify-center h-[200px]">
              <IconLoader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-[200px] text-gray-500">
              <p>Failed to load users</p>
            </div>
          ) : users.length === 0 ? (
            <div className="flex items-center justify-center h-[200px] text-gray-500">
              <p>No organization users found</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {users.map((user) => (
                <div key={user.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary font-medium">
                      {getInitials(user.name ?? user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{user.name}</p>
                    <p className="text-sm text-gray-500 truncate">{user.email}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="primary" onClick={() => setOpen(false)}>
              Done
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
