import { createServerSupabaseClient } from "@/lib/supabase/server"

export async function generateMetadata({ params }: { params: Promise<{ creator: string }> }) {
  const { creator } = await params
  const db = await createServerSupabaseClient()
  const { data } = await db.from("profiles").select("full_name").eq("id", creator).maybeSingle()
  return { title: data?.full_name ? `${data.full_name} · Store` : "Store" }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
