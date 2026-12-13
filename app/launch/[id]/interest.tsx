"use client"

import { useState } from "react"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { ContactMethod } from "@/components/sell/contact-method"
import { Input } from "@/components/ui/input"

export const choices = [
  ["use", "I’d use it"],
  ["buy", "I’d buy it"],
  ["waitlist", "Join waitlist"],
]

export function Interest({
  id,
  method,
  initial,
  email,
}: {
  id: string
  method: string
  initial: { intent: string; contact: string | null } | null
  email?: string
}) {
  const [saved, setSaved] = useState(initial?.intent)
  const [choice, setChoice] = useState(initial?.intent ?? "")
  const [contact, setContact] = useState(
    method === "email"
      ? initial?.contact?.includes("@")
        ? initial.contact
        : (email ?? "")
      : initial?.contact?.includes("@")
        ? ""
        : (initial?.contact ?? ""),
  )
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  async function save(remove = false) {
    setBusy(true)
    try {
      const { error } = remove
        ? await supabase.from("product_interest").delete().eq("product_id", id)
        : await supabase.rpc("submit_interest", {
            launch_id: id,
            choice,
            details: method === "none" ? null : contact.trim(),
          })
      if (error) throw error
      setSaved(remove ? undefined : choice)
      if (remove) {
        setChoice("")
        setContact("")
      }
      setMessage(
        remove
          ? "Response removed."
          : choice === "waitlist"
            ? "You’re on the waitlist."
            : "Response saved. You can change it anytime.",
      )
    } catch {
      setMessage("Couldn’t save changes. Check your details and try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="space-y-4 rounded-2xl border p-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <fieldset disabled={busy} className="space-y-4">
        <legend className="text-xl font-bold">How interested are you?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {choices.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              aria-pressed={choice === value}
              variant={choice === value ? "default" : "outline"}
              onClick={() => {
                setChoice(value)
                setMessage("")
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        {method !== "none" && (
          <label className="block space-y-2">
            <span className="font-medium">
              {method === "email" ? "Email address" : "Mobile number"}
            </span>
            <Input
              required
              type={method === "email" ? "email" : "tel"}
              autoComplete={method === "email" ? "email" : "tel"}
              maxLength={method === "email" ? 254 : 24}
              placeholder={
                method === "email" ? "you@example.com" : "+91 98765 43210"
              }
              value={contact}
              onChange={(e) => {
                setContact(e.target.value)
                setMessage("")
              }}
              pattern={method === "email" ? undefined : "[+]?[0-9 ]{7,23}"}
              title={
                method === "phone"
                  ? "Use digits, spaces and an optional leading +"
                  : undefined
              }
            />
            <span className="block text-sm text-muted-foreground">
              Submitting shares your{" "}
              {method === "email" ? "email" : "mobile number"} and choice with
              this seller so they can follow up about this product.
            </span>
          </label>
        )}
        <Button
          disabled={!choice || busy}
          type="submit"
          className="w-full bg-violet-700 text-white hover:bg-violet-800"
        >
          {busy
            ? "Saving…"
            : saved
              ? "Update response"
              : choice === "waitlist"
                ? "Join the waitlist"
                : "Submit interest"}
        </Button>
        {saved && (
          <Button type="button" variant="ghost" onClick={() => save(true)}>
            Remove response
          </Button>
        )}
      </fieldset>
      <p role="status" className="text-sm">
        {message || "No payment or purchase commitment."}
      </p>
    </form>
  )
}

export function Subscribe({
  creator,
  email,
  subscribed,
}: {
  creator: string
  email?: string
  subscribed: boolean
}) {
  const [on, setOn] = useState(subscribed)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  return (
    <section className="space-y-3 rounded-2xl bg-muted p-5">
      <h2 className="font-bold">
        {on ? "You’re subscribed" : "Get a store launch alert"}
      </h2>
      <p className="break-words text-sm">
        {email
          ? `We’ll send one email to ${email} when this seller’s first product goes live. Your subscription address stays private.`
          : "Verify your account email to receive a launch alert."}
      </p>
      <Button
        disabled={busy || (!email && !on)}
        variant="outline"
        onClick={async () => {
          setBusy(true)
          try {
            const { error } = on
              ? await supabase
                  .from("store_alerts")
                  .delete()
                  .eq("creator_id", creator)
              : await supabase
                  .from("store_alerts")
                  .insert({ creator_id: creator })
            if (error && error.code !== "23505") throw error
            setOn(!on)
            setError(false)
          } catch {
            setError(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        {on ? "Unsubscribe" : "Subscribe to this store"}
      </Button>
      {error && (
        <p role="alert">
          Couldn’t update your subscription. Refresh and try again.
        </p>
      )}
    </section>
  )
}
export function ShareLaunch() {
  const [result, setResult] = useState("")
  return (
    <>
      <Button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              window.location.href.split(/[?#]/)[0],
            )
            setResult("Link copied")
          } catch {
            setResult(window.location.href)
          }
        }}
      >
        Copy public link
      </Button>{" "}
      <span role="status" className="break-all">
        {result}
      </span>
    </>
  )
}

export function ContactSettings({
  id,
  initial,
}: {
  id: string
  initial: string
}) {
  const [method, setMethod] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  return (
    <fieldset disabled={busy} className="space-y-3 rounded-xl border p-4">
      <ContactMethod
        contactMethod={method}
        setContactMethod={(value) => {
          setMethod(value)
          setMessage("")
        }}
      />
      <Button
        variant="outline"
        onClick={async () => {
          setBusy(true)
          try {
            const { error } = await supabase
              .from("digital_products")
              .update({ contact_method: method })
              .eq("id", id)
              .eq("status", "coming_soon")
              .select("id")
              .single()
            if (error) throw error
            setMessage(
              "Saved for future responses. Existing contacts are unchanged.",
            )
          } catch {
            setMessage("Couldn’t update your settings. Please try again.")
          } finally {
            setBusy(false)
          }
        }}
      >
        Save contact preference
      </Button>
      <p role="status" className="text-sm">
        {message}
      </p>
    </fieldset>
  )
}
