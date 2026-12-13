import { createServerSupabaseClient } from "@/lib/supabase/server"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await createServerSupabaseClient()
  const { data } = await db.from("campaigns").select("title").eq("id", id).maybeSingle()
  return { title: data?.title ? `${data.title} · Product` : "Product" }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
