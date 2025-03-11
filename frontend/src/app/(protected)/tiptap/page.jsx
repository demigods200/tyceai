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
                  type: "bulletList",
                  content: [
                    {
                      type: "listItem",
                      content: [
                        {
                          type: "text",
                          text: "Meeting Announcement:",
                        },
                      ],
                    },
                    {
                      type: "bulletList",
                      content: [
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "A meeting is scheduled for Monday.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Primary agenda is to prepare for the upcoming Citibank call.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Session ensures alignment on objectives and strategies.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Participation is encouraged for successful interaction with Citibank.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Further details will be provided shortly.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "For inquiries, contact the coordination team.",
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: "listItem",
                      content: [
                        {
                          type: "text",
                          text: "Benefits of Meetings:",
                        },
                      ],
                    },
                    {
                      type: "bulletList",
                      content: [
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Collaboration: Facilitates team collaboration on projects.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Communication Improvement: Enhances communication among team members.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Decision Making: Provides a platform for decision-making and consensus.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Feedback and Input: Encourages feedback and discussion on improvements.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Networking: Serves as an opportunity to build connections.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Accountability: Tracks progress and assigns tasks.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Clarity: Clarifies goals, expectations, and responsibilities.",
                            },
                          ],
                        },
                        {
                          type: "listItem",
                          content: [
                            {
                              type: "text",
                              text: "Innovation: Encourages brainstorming for innovative ideas.",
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
