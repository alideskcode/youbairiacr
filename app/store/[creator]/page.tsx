import Link from "next/link"
import { notFound } from "next/navigation"
import { createServerSupabaseClient } from "@/lib/supabase/server"
import { LaunchCard } from "@/components/sell/launch-card"

export default async function Store({
  params,
}: {
  params: Promise<{ creator: string }>
}) {
  const { creator } = await params
  const db = await createServerSupabaseClient()
  const { data, error } = await db
    .from("digital_products")
    .select("id,title,description,category,thumbnail_url,price")
    .eq("creator_id", creator)
    .eq("status", "active")
    .order("created_at", { ascending: false })
  if (error && error.code !== "22P02") throw error
  if (!data?.length) notFound()
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-5 py-12">
      <h1 className="text-3xl font-bold">Now available in this store</h1>
      <div className="grid gap-6 sm:grid-cols-2">
        {data.map((p) => (
          <Link key={p.id} href={"/launch/" + p.id} className="space-y-3">
            <LaunchCard {...p} cover={p.thumbnail_url} />
            <p className="font-bold">${Number(p.price).toFixed(2)} USD →</p>
          </Link>
        ))}
      </div>
    </main>
  )
}
