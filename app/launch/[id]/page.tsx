import { notFound } from "next/navigation"
import Link from "next/link"
import { createServerSupabaseClient } from "@/lib/supabase/server"
import { LaunchCard } from "@/components/sell/launch-card"
import { Interest, ShareLaunch, Subscribe, ContactSettings } from "./interest"

export default async function Launch({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const db = await createServerSupabaseClient()
  const { data: product, error } = await db
    .from("digital_products")
    .select("*")
    .eq("id", id)
    .single()
  if (error && !["PGRST116", "22P02"].includes(error.code)) throw error
  if (!product || product.status === "archived") notFound()
  const {
    data: { user },
  } = await db.auth.getUser()
  const owner = user?.id === product.creator_id
  const soon = product.status === "coming_soon"
  const { data: live, error: liveError } = await db
    .from("digital_products")
    .select("id")
    .eq("creator_id", product.creator_id)
    .eq("status", "active")
    .limit(1)
  if (liveError) throw liveError
  const storeLive = !!live?.length
  let panel
  if (soon && owner) {
    const responses: { intent: string; contact: string | null }[] = []
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await db
        .rpc("launch_responses", { launch_id: id })
        .order("intent")
        .order("contact")
        .range(offset, offset + 499)
      if (error) throw error
      responses.push(...data)
      if (data.length < 500) break
    }
    panel = (
      <section className="space-y-4">
        <h2 className="font-semibold">Your results · visible only to you</h2>
        {Object.entries({
          use: "Would use",
          buy: "Would buy",
          waitlist: "Waitlist",
        }).map(([intent, label]) => {
          const group = responses.filter((r) => r.intent === intent)
          return (
            <details className="rounded-xl bg-muted p-4" key={intent}>
              <summary className="cursor-pointer font-medium">
                {label} · {group.length}
              </summary>
              <ul className="mt-2 max-h-64 overflow-auto">
                {group.map((r, i) => (
                  <li key={i} className="break-all border-t py-2">
                    {r.contact || "No contact shared"}
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
        <ContactSettings id={id} initial={product.contact_method} />
        <ShareLaunch />
      </section>
    )
  } else if (soon && user) {
    const { data, error } = await db
      .from("product_interest")
      .select("intent,contact")
      .eq("product_id", id)
      .eq("user_id", user.id)
      .maybeSingle()
    if (error) throw error
    const { data: alert, error: alertError } = await db
      .from("store_alerts")
      .select("id")
      .eq("creator_id", product.creator_id)
      .maybeSingle()
    if (alertError) throw alertError
    panel = (
      <>
        <Interest
          id={id}
          method={product.contact_method}
          initial={data}
          email={user.email}
        />
        {!storeLive && (
          <Subscribe
            creator={product.creator_id}
            email={user.email_confirmed_at ? user.email : undefined}
            subscribed={!!alert}
          />
        )}
      </>
    )
  } else if (soon) {
    panel = (
      <Link
        className="block rounded-xl bg-violet-700 p-4 text-center font-bold text-white"
        href={`/login?callbackUrl=/launch/${id}`}
      >
        Sign in to share interest, join the waitlist or follow this store
      </Link>
    )
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 px-5 py-12">
      <h1 className="font-bold uppercase tracking-widest">
        {soon
          ? "Coming soon"
          : product.status === "draft"
            ? "Private draft"
            : "Available now"}
      </h1>
      <LaunchCard {...product} cover={product.thumbnail_url} />
      {(!soon || product.price > 0) && (
        <p className="text-xl font-bold">
          {soon && "Target price · "}${Number(product.price).toFixed(2)} USD
        </p>
      )}
      {panel}
      {storeLive && (
        <Link
          href={"/store/" + product.creator_id}
          className="block text-center underline"
        >
          Visit the live store
        </Link>
      )}
    </main>
  )
}
