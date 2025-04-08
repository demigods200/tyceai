import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { IconLock, IconLogout, IconPhotoEdit, IconUserCircle } from "@tabler/icons-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

async function updateProfile(formData: FormData) {
  "use server"

  const supabase = createServerComponentClient({ cookies })
  const firstName = formData.get("firstName")
  const lastName = formData.get("lastName")
  await supabase.auth.updateUser({
    data: {
      name: `${firstName} ${lastName}`,
    },
  })
  revalidatePath("/new/profile")
}

async function logout() {
  "use server"

  const supabase = createServerComponentClient({ cookies })
  await supabase.auth.signOut()
  redirect("/login")
}

export default async function Profile() {
  const supabase = createServerComponentClient({ cookies })
  const userResponse = await supabase.auth.getUser()
  const userInfo = userResponse.data.user
  if (!userInfo) {
    redirect("/")
  }

  const [firstName, lastName] = userInfo?.user_metadata?.name.split(" ") ?? ["", ""]

  return (
    <div className="py-20 mx-auto max-w-4xl">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="size-14 rounded-full">
            <AvatarImage src={userInfo.user_metadata.picture} />
            <AvatarFallback className="bg-[#e0e0e0]">
              {firstName[0]}
              {lastName[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-medium text-[#4f4f4f]">{userInfo.user_metadata.name}</h1>
            <p className="text-lg text-[#828282]">{userInfo.email}</p>
          </div>
        </div>
        <form action={logout}>
          <Button type="submit" variant="ghost" className="text-neutral-500 text-base [&_svg]:size-5">
            Logout
            <IconLogout />
          </Button>
        </form>
      </div>

      <Tabs defaultValue="account">
        <TabsList>
          <TabsTrigger value="account" className="gap-2 rounded-md">
            <IconUserCircle size={20} />
            Profile information
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2 rounded-md">
            <IconLock size={20} />
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="account" className="flex flex-col md:flex-row md:gap-8">
          <form className="contents" action={updateProfile}>
            <div className="mb-6 mt-2 md:mb-0 md:w-1/4">
              <div className="flex w-full aspect-square bg-white flex-col items-center justify-center rounded-lg border border-[#e0e0e0] p-4">
                <IconPhotoEdit className="mb-2 text-[#828282]" size={24} />
              </div>
            </div>

            <div className="md:w-3/4 space-y-6 mt-2">
              <div>
                <label htmlFor="firstName" className="mb-1 block text-[#4f4f4f]">
                  First name
                </label>
                <Input
                  id="firstName"
                  name="firstName"
                  type="text"
                  defaultValue={firstName}
                  placeholder="Enter first name..."
                  className="w-full rounded-lg border border-[#e0e0e0] p-3 text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="mb-1 block text-[#4f4f4f]">
                  Last name
                </label>
                <Input
                  id="lastName"
                  name="lastName"
                  type="text"
                  defaultValue={lastName}
                  placeholder="Enter last name..."
                  className="w-full rounded-lg border border-[#e0e0e0] p-3 text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-1 block text-[#4f4f4f]">
                  Email
                </label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    disabled
                    defaultValue={userInfo.email}
                    className="w-full rounded-lg border border-[#e0e0e0] bg-[#f2f2f2] p-3 pr-10 text-[#4f4f4f] focus:outline-hidden"
                  />
                  <IconLock size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#828282]" />
                </div>
              </div>

              <Button type="submit" variant="primary">
                Save
              </Button>
            </div>
          </form>
        </TabsContent>
        <TabsContent value="security">
          <form className="md:w-3/4 space-y-6">
            <div>
              <label htmlFor="password" className="mb-1 block text-[#4f4f4f]">
                Password
              </label>
              <Input
                id="password"
                type="password"
                name="password"
                placeholder="Enter current password"
                className="w-full rounded-lg border border-[#e0e0e0] p-3 text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="newPassword" className="mb-1 block text-[#4f4f4f]">
                New Password
              </label>
              <Input
                id="newPassword"
                type="password"
                name="newPassword"
                placeholder="Enter New Password"
                className="w-full rounded-lg border border-[#e0e0e0] p-3 text-[#4f4f4f] placeholder-[#828282] focus:border-[#4f4f4f] focus:outline-hidden"
              />
            </div>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  )
}
