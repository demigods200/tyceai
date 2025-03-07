import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import ActionBar from "@/components/editor/action-bar"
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
    <div className="bg-neutral-100">
      <TiptapEditor
        content={{
          type: "doc",
          content: [
            {
              type: "page",
              attrs: {
                marginTop: 96,
                marginBottom: 96,
                marginLeft: 96,
                marginRight: 96,
              },
              content: [
                {
                  type: "paragraph",
                  attrs: {
                    rightIndent: 0,
                    leftIndent: 0,
                    textAlign: "left",
                  },
                  content: [
                    {
                      type: "text",
                      text: "Hello ",
                      marks: [
                        {
                          type: "textStyle",
                          attrs: {
                            generated: true,
                          },
                        },
                      ],
                    },
                    {
                      type: "signature",
                    },
                    {
                      type: "text",
                      text: " ",
                    },
                    {
                      type: "signature",
                    },
                  ],
                },
              ],
            },
          ],
        }}
        fileName="Document"
        menuActions={<ActionBar />}>
        <ContentPreview />
      </TiptapEditor>
    </div>
  )
}
