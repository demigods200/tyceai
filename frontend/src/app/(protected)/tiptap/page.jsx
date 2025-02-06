import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { SparklesIcon } from "lucide-react"

import ContentPreview from "@/components/editor/ContentPreview"
import TiptapEditor from "@/components/editor/TiptapEditor"
import { Button } from "@/components/ui/button"

export default async function Page() {
  const supabase = createServerComponentClient({ cookies })
  const user = await supabase.auth.getUser()
  const userRole = user.data.user?.user_metadata?.role

  // if (userRole !== "developer") {
  //   throw redirect("/")
  // }
  //
  return (
    <div className="bg-neutral-100">
      <TiptapEditor
        fileName="Document"
        menuActions={
          <div>
            <Button className="bg-gradient-to-r from-[#0061FD] from-5% to-[#89B6FF] to-[114%] font-bold">
              <SparklesIcon fill="white" />
              AI prompts
            </Button>
          </div>
        }>
        <ContentPreview />
      </TiptapEditor>
    </div>
  )
}
