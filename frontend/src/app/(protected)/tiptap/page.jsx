import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import ContentPreview from "@/components/editor/ContentPreview"
import TiptapEditor from "@/components/editor/TiptapEditor"

export default async function Page() {
  const supabase = createServerComponentClient({ cookies })
  const user = await supabase.auth.getUser()
  const userRole = user.data.user?.user_metadata?.role

  // if (userRole !== "developer") {
  //   throw redirect("/")
  // }

  return (
    <div>
      <TiptapEditor content="">
        <ContentPreview />
      </TiptapEditor>
    </div>
  )
}
