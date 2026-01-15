import { IconFolder, IconUsers } from "@tabler/icons-react"
import { useNavigate } from "react-router"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type RootFolderViewProps = {
  navigate: ReturnType<typeof useNavigate>
}

export default function RootFolderView({ navigate }: RootFolderViewProps) {
  return (
    <div className="flex gap-6">
      <Card
        className="flex-1 cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => {
          // Navigate with a query param to indicate we want to show documents
          // The file-manager will use this to show FileList instead of RootFolderView
          navigate("/files?view=documents", { replace: true })
        }}>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-3">
              <IconFolder className="size-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">My Documents</CardTitle>
              <CardDescription>Your personal documents and folders</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-neutral-600">Access and manage your personal files</p>
        </CardContent>
      </Card>

      <Card
        className="flex-1 cursor-pointer transition-all hover:shadow-md hover:border-primary/50"
        onClick={() => navigate("/files/team-drives")}>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-3">
              <IconUsers className="size-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">Team Drives</CardTitle>
              <CardDescription>Shared documents and folders with your team</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-neutral-600">Collaborate on shared team files</p>
        </CardContent>
      </Card>
    </div>
  )
}
