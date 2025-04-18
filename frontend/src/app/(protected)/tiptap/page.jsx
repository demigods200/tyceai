import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import ActionBar from "@/components/editor/action-bar"
import ContentPreview from "@/components/editor/ContentPreview"
import TiptapEditor from "@/components/editor/TiptapEditor"

export default async function Page() {
  const supabase = createServerComponentClient({ cookies })
  const user = await supabase.auth.getUser()

  if (!user) {
    throw redirect("/")
  }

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
                  type: "table",
                  content: [
                    {
                      type: "tableRow",
                      content: [
                        {
                          type: "tableHeader",
                          content: [
                            {
                              type: "paragraph",
                              content: [{ type: "text", text: "1" }],
                            },
                          ],
                        },
                        {
                          type: "tableHeader",
                          content: [
                            {
                              type: "paragraph",
                              content: [{ type: "text", text: "2" }],
                            },
                          ],
                        },
                        {
                          type: "tableHeader",
                          content: [
                            {
                              type: "paragraph",
                              content: [{ type: "text", text: "3" }],
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: "tableRow",
                      content: [
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: "tableRow",
                      content: [
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                        {
                          type: "tableCell",
                          content: [
                            {
                              type: "paragraph",
                            },
                          ],
                        },
                      ],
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
