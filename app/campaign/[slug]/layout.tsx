import { createServerSupabaseClient } from "@/lib/supabase/server"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = await createServerSupabaseClient()
  const { data } = await db.from("campaigns").select("title").eq("slug", slug).maybeSingle()
  return { title: data?.title ? `${data.title} · Campaign` : "Campaign" }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
