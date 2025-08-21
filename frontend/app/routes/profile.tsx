import { IconLock, IconLogout, IconUserCircle } from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"
import { Form, redirect, useNavigate } from "react-router"

import CreditsDisplay from "@/components/profile/credits-display"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createClient as createClientClientSide } from "@/lib/supabase/client"
import { createClient } from "@/lib/supabase/server"
import type { Route } from "./+types/profile"

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData()
  const { supabase } = createClient(request)
  const firstName = formData.get("firstName")
  const lastName = formData.get("lastName")
  await supabase.auth.updateUser({
    data: {
      name: `${firstName} ${lastName}`,
    },
  })
}

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase } = createClient(request)
  const userResponse = await supabase.auth.getSession()
  const userInfo = userResponse.data.session?.user
  if (!userInfo) {
    throw redirect("/signin")
  }
  return { userInfo }
}

export default function Profile({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { userInfo } = loaderData
  const [firstName, lastName] = userInfo.user_metadata?.name?.split(" ") ?? ["", ""]

  return (
    <div className="py-20 mx-auto max-w-4xl">
      <div className="mb-10 flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="size-14 rounded-full">
            <AvatarImage src={userInfo.user_metadata.picture} />
            <AvatarFallback className="bg-[#C8E3FF] capitalize">
              {firstName?.[0] ?? userInfo.email?.at(0)}
              {lastName?.[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-semibold text-[#08091B]">{userInfo.user_metadata?.name ?? userInfo.email}</h1>
            <p className="text-base text-[#434459]">{Boolean(userInfo.user_metadata?.name) && userInfo.email}</p>
          </div>
        </div>
        <Button
          type="submit"
          variant="ghost"
          className="text-neutral-500 text-base [&_svg]:size-5"
          onClick={async () => {
            const supabase = createClientClientSide()
            // clear query client cache on logout
            queryClient.clear()
            await supabase.auth.signOut()
            navigate("/signin")
          }}>
          Logout
          <IconLogout />
        </Button>
      </div>

      <Tabs defaultValue="account" className="flex flex-col gap-2.5">
        <TabsList className="self-start">
          <TabsTrigger value="account" className="gap-2 rounded-md">
            <IconUserCircle size={24} />
            Profile information
          </TabsTrigger>
        </TabsList>

        <TabsContent value="account" className="flex flex-col gap-10">
          <Form method="post" className="flex flex-col md:flex-row md:gap-8">
            {/* <div className="mb-6 mt-2 md:mb-0 md:w-1/4">
              <div className="flex w-full aspect-square bg-white flex-col items-center justify-center rounded-lg border border-[#e0e0e0] p-4">
                <IconPhotoEdit className="mb-2 text-[#828282]" size={24} />
              </div>
            </div> */}

            <div className="md:w-1/2 space-y-6 mt-2">
              <div>
                <label htmlFor="firstName" className="mb-1 block text-[#08091B] font-medium">
                  First name
                </label>
                <Input
                  id="firstName"
                  name="firstName"
                  type="text"
                  defaultValue={firstName}
                  placeholder="Enter first name..."
                  className="w-full rounded-lg border-[0.5] border-[#e0e0e0] text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="mb-1 block text-[#08091B] font-medium">
                  Last name
                </label>
                <Input
                  id="lastName"
                  name="lastName"
                  type="text"
                  defaultValue={lastName}
                  placeholder="Enter last name..."
                  className="w-full rounded-lg border-[0.5] border-[#e0e0e0] text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-1 block text-[#08091B] font-medium">
                  Email
                </label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    disabled
                    defaultValue={userInfo.email}
                    className="w-full rounded-lg border-[0.5] border-[#e0e0e0] bg-[#f2f2f2] pr-10 text-[#4f4f4f] focus:outline-hidden"
                  />
                  <IconLock size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#828282]" />
                </div>
              </div>

              <Button type="submit" variant="primary">
                Save
              </Button>
            </div>
          </Form>
          <CreditsDisplay userId={userInfo.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
