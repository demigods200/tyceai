import UpdatePasswordForm from "./change-password"
import UpdateEmailForm from "./update-email"
import UpdateProfileForm from "./update-profile"

export default function Page() {
  return (
    <section className="container mx-auto my-8 space-y-12">
      <h1 className="text-3xl font-bold">Settings</h1>
      <div className="flex justify-center gap-12">
        <UpdateProfileForm />
        <UpdatePasswordForm />
        <UpdateEmailForm />
      </div>
    </section>
  )
}
