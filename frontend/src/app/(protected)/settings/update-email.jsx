"use client"

import { useState } from "react"
import { toast } from "@/hooks/use-toast"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function UpdateEmailForm() {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClientComponentClient()

  const handleSubmit = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const newEmail = formData.get("new-email").toString()

    setIsLoading(true)

    try {
      await supabase.auth.updateUser({ email: newEmail })
      toast({
        title: "Success",
        description: "Email updated successfully",
      })
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update email. Please try again.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Update Email</CardTitle>
        <CardDescription>Change your password to keep your account secure</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-email">New Email</Label>
            <Input id="new-email" name="new-email" type="text" required />
          </div>

          <Button type="submit" className="w-full bg-primary" disabled={isLoading}>
            {isLoading ? "Updating..." : "Update Email"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
