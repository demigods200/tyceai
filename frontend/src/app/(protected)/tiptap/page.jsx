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

                {
                  content: [
                    {
                      content: [
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Section",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Description",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableHeader",
                        },
                      ],
                      type: "tableRow",
                    },
                    {
                      content: [
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Context",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Citibank is undergoing a significant technological transformation to modernize its operations. This includes a strategic partnership with Google Cloud to migrate approximately 500 applications, which aims to enhance productivity, reduce costs, and improve service offerings.",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                      ],
                      type: "tableRow",
                    },
                    {
                      content: [
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Goals",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "The primary goals are to leverage Google Cloud's infrastructure for improved digital offerings, streamline workflows, and implement advanced AI capabilities using Vertex AI, thereby positioning Citibank as a technologically advanced institution.",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                      ],
                      type: "tableRow",
                    },
                    {
                      content: [
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Deliverables",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                        {
                          attrs: { colspan: 1, colwidth: null, rowspan: 1 },
                          content: [
                            {
                              content: [
                                {
                                  marks: [],
                                  text: "Successful migration of applications to Google Cloud, enhanced AI capabilities in software development, document processing, and customer service operations, and a comprehensive risk management plan to address potential challenges during the migration.",
                                  type: "text",
                                },
                              ],
                              type: "paragraph",
                            },
                          ],
                          type: "tableCell",
                        },
                      ],
                      type: "tableRow",
                    },
                  ],
                  marks: null,
                  type: "table",
                },

                {
                  attrs: { generated: false, leftIndent: 10, rightIndent: 10, textAlign: null },
                  content: [
                    { text: "**Executive Summary**", type: "text" },
                    {
                      attrs: {
                        generated: false,
                        leftIndent: 10,
                        rightIndent: 10,
                        textAlign: null,
                      },
                      json_pointer: "/content/0/content/7/content/0/content/1",
                      type: "paragraph",
                    },
                    {
                      content: [
                        {
                          content: [
                            {
                              attrs: { colspan: 1, rowspan: 1 },
                              content: [
                                {
                                  content: [
                                    {
                                      text: "Context and Purpose",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                              ],
                              type: "tableHeader",
                            },
                            {
                              attrs: { colspan: 1, rowspan: 1 },
                              content: [
                                {
                                  content: [
                                    {
                                      text: "Goals and Deliverables",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                              ],
                              type: "tableHeader",
                            },
                          ],
                          type: "tableRow",
                        },
                        {
                          content: [
                            {
                              attrs: { colspan: 1, rowspan: 1 },
                              content: [
                                {
                                  content: [
                                    {
                                      text: "Citibank is undergoing a significant transformation to modernize its operations and improve its technological infrastructure. This initiative, driven by a strategic partnership with Google Cloud, focuses on enhancing Citibank’s digital offerings and operational efficiency.",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                              ],
                              type: "tableCell",
                            },
                            {
                              attrs: { colspan: 1, rowspan: 1 },
                              content: [
                                {
                                  content: [
                                    {
                                      text: "- Migrate 500 applications to Google Cloud.",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                                {
                                  content: [
                                    {
                                      text: "- Implement Vertex AI for generative AI capabilities.",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                                {
                                  content: [
                                    {
                                      text: "- Enhance digital product offerings and streamline workflows.",
                                      type: "text",
                                    },
                                  ],
                                  type: "paragraph",
                                },
                              ],
                              type: "tableCell",
                            },
                          ],
                          type: "tableRow",
                        },
                      ],
                      type: "table",
                    },
                    {
                      attrs: {
                        generated: false,
                        leftIndent: 10,
                        rightIndent: 10,
                        textAlign: null,
                      },
                      json_pointer: "/content/0/content/7/content/0/content/2",
                      type: "paragraph",
                    },
                  ],
                  type: "paragraph",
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
