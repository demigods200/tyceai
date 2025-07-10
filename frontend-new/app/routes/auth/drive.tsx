import { createClient } from "@/lib/supabase/server";
import type { Route } from "./+types/drive";
import { redirect } from "react-router";

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase } = createClient(request)
  const res = await supabase.auth.getSession()
  const session = res.data.session
  if (!session) {
    return redirect("/signin")
  }
  request.headers.set("Authorization", `Bearer ${session.access_token}`)
  const url = new URL(decodeURIComponent(request.url.split("next=").at(1)!))
  url.searchParams.set("drive", "")
  return fetch(`${import.meta.env.VITE_API_URL}/google/?next=${url}`, {
    headers: request.headers,
    redirect: "manual",
  })
}
