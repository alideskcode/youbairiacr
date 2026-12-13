import { createServiceSupabaseClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const {
    CRON_SECRET,
    RESEND_API_KEY,
    STORE_ALERT_FROM,
    NEXT_PUBLIC_SITE_URL,
  } = process.env
  if (
    !CRON_SECRET ||
    req.headers.get("authorization") !== `Bearer ${CRON_SECRET}`
  )
    return new Response(null, { status: 401 })
  const db = createServiceSupabaseClient()
  if (!db || !RESEND_API_KEY || !STORE_ALERT_FROM || !NEXT_PUBLIC_SITE_URL)
    return Response.json(
      { error: "Missing store alert configuration" },
      { status: 503 },
    )
  const { data, error } = await db.rpc("pending_store_alerts")
  if (error)
    return Response.json(
      { error: "Cannot load subscriptions" },
      { status: 500 },
    )
  let sent = 0
  const deadline = Date.now() + 22000
  for (const alert of data) {
    if (Date.now() >= deadline) break
    const url = new URL("/store/" + alert.creator_id, NEXT_PUBLIC_SITE_URL)
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "store-alert-" + alert.id,
      },
      body: JSON.stringify({
        from: STORE_ALERT_FROM,
        to: [alert.email],
        subject: "A store you follow is live on Youbairia",
        text: `The store you subscribed to has published its first product. Visit the store at ${url}\n\nYou requested this one-time alert on Youbairia. No further emails will be sent for this subscription.`,
      }),
    })
    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) break
      continue
    }
    const { error } = await db
      .from("store_alerts")
      .update({ sent_at: new Date().toISOString() })
      .eq("id", alert.id)
    if (error) break
    sent++
    await new Promise((resolve) => setTimeout(resolve, 550))
  }
  return Response.json(
    { sent, pending: data.length - sent },
    { status: data.length > 0 && !sent ? 502 : 200 },
  )
}
