"use client"

import { useState } from "react"
import { toast } from "@/hooks/use-toast"
import useUser from "@/hooks/use-user"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function UpdateProfileForm() {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClientComponentClient()
  const user = useUser()

  if (!user) {
    return null
  }

  const [ firstName, lastName ] = user.user_metadata.name.split(" ")

  const handleSubmit = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const firstName = formData.get("first-name").toString()
    const lastName = formData.get("last-name").toString()
    const fullName = `${firstName} ${lastName}`

    setIsLoading(true)

    try {
      await supabase.auth.updateUser({ data: { firstName, lastName, name: fullName, full_name: fullName } })
      await supabase.auth.refreshSession()
      toast({
        title: "Success",
        description: "Profile updated successfully",
      })
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update profile. Please try again.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Update Profile</CardTitle>
        <CardDescription>Change your password to keep your account secure</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="first-name">First Name</Label>
            <Input
              id="first-name"
              name="first-name"
              type="text"
              defaultValue={firstName}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="last-name">Last Name</Label>
            <Input
              id="last-name"
              name="last-name"
              type="text"
              defaultValue={lastName}
              required
            />
          </div>

          <Button type="submit" className="w-full bg-primary" disabled={isLoading}>
            {isLoading ? "Updating..." : "Update Profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
