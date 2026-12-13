"use client"

import { ContactMethod } from "@/components/sell/contact-method"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Check,
  Rocket,
  Telescope,
  NotebookPen,
  ArrowRight,
  ImagePlus,
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { supabase } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LaunchCard } from "@/components/sell/launch-card"
import { createProductSchema } from "@/lib/validators/ai-create"

const modes = [
  {
    value: "active",
    title: "Publish now",
    detail: "Put your finished product on a public page.",
    icon: Rocket,
  },
  {
    value: "draft",
    title: "Save draft",
    detail: "Keep your listing private while you build.",
    icon: NotebookPen,
  },
  {
    value: "coming_soon",
    title: "Coming Soon",
    detail: "Find out who would use it and who would pay.",
    icon: Telescope,
  },
] as const

export default function AddProductPage() {
  const router = useRouter()
  const reduced = useReducedMotion()
  const [uid, setUid] = useState("")
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState("Software")
  const [cover, setCover] = useState<File>()
  const [preview, setPreview] = useState("")
  const [mode, setMode] = useState<(typeof modes)[number]>(modes[0])
  const [contactMethod, setContactMethod] = useState("email")
  const [price, setPrice] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [ideas, setIdeas] = useState<{ id: string; title: string }[]>([])
  const soon = mode.value === "coming_soon"
  const levels = [
    "What are you building?",
    "Give it a face",
    "Choose your launch",
    "Set the stakes",
    "Ready for liftoff?",
  ]

  useEffect(() => {
    async function start() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return router.replace("/login?callbackUrl=/sell/product")
      setUid(user.id)
      const { data } = await supabase
        .from("digital_products")
        .select("id,title")
        .eq("creator_id", user.id)
        .eq("status", "coming_soon")
        .order("created_at", { ascending: false })
      setIdeas(data ?? [])
    }
    start()
  }, [router])

  useEffect(() => {
    const url = cover ? URL.createObjectURL(cover) : ""
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [cover])

  function move(next: number) {
    setError("")
    setStep(next)
  }

  async function save() {
    setBusy(true)
    setError("")
    const id = crypto.randomUUID()
    const uploaded: { bucket: string; path: string }[] = []
    async function upload(bucket: string, file: File, index: number) {
      const path =
        uid +
        "/" +
        id +
        "/" +
        index +
        "-" +
        file.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const { error } = await supabase.storage.from(bucket).upload(path, file)
      if (error) throw new Error(error.message)
      uploaded.push({ bucket, path })
      return path
    }
    try {
      const product = createProductSchema.parse({
        title: title.trim(),
        description: description.trim(),
        category,
        price: Number(price),
        status: mode.value,
      })
      if (cover) {
        const path = await upload("launch-covers", cover, 0)
        product.thumbnail_url = supabase.storage
          .from("launch-covers")
          .getPublicUrl(path).data.publicUrl
      }
      if (!soon)
        for (const [i, file] of files.entries())
          await upload("launch-files", file, i)
      const { error } = await supabase.from("digital_products").insert({
        ...product,
        id,
        creator_id: uid,
        contact_method: soon ? contactMethod : "none",
      })
      if (error) throw new Error(error.message)
      router.push("/launch/" + id)
    } catch (err) {
      await Promise.allSettled(
        uploaded.map(({ bucket, path }) =>
          supabase.storage.from(bucket).remove([path]),
        ),
      )
      setError(
        err instanceof Error ? err.message : "Couldn’t save your listing.",
      )
      setBusy(false)
    }
  }

  if (!uid) return <p className="p-12 text-center">Preparing launch…</p>
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link className="mb-4 block text-sm underline" href="/sell/marketplace">
        Create a marketplace listing for a course, community, download or bundle
      </Link>
      <header className="relative overflow-hidden rounded-t-3xl bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-700 p-7 text-white">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
          Youbairia · Launch lab <span>Level {step + 1} / 5</span>
        </div>
        <div className="relative my-8 flex justify-between before:absolute before:inset-x-4 before:top-1/2 before:h-px before:bg-white/30">
          {levels.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              aria-current={i === step ? "step" : undefined}
              disabled={busy || i >= step}
              onClick={() => move(i)}
              className={
                "relative grid size-10 place-items-center rounded-full font-bold transition-colors " +
                (i === step
                  ? "bg-lime-300 text-indigo-950 ring-4 ring-white/20"
                  : i < step
                    ? "bg-white text-indigo-900"
                    : "bg-indigo-950 text-violet-200")
              }
            >
              {i < step ? (
                <Check size={18} />
              ) : i === step ? (
                <Rocket size={21} />
              ) : (
                i + 1
              )}
            </button>
          ))}
        </div>
        <h1 className="text-3xl font-bold tracking-tight" aria-live="polite">
          {levels[step]}
        </h1>
      </header>
      <form
        className="rounded-b-3xl border bg-card p-6 shadow-xl sm:p-8"
        onSubmit={(e) => {
          e.preventDefault()
          if (busy) return
          if (!title.trim() || !description.trim())
            return setError("Enter a name and a short pitch.")
          if (step === 4) void save()
          else move(step + 1)
        }}
      >
        <motion.fieldset
          disabled={busy}
          key={step}
          initial={reduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="min-w-0 space-y-5 [&_label]:block [&_label]:space-y-2 [&_label]:font-medium"
        >
          {step === 0 && (
            <>
              <label>
                Product name
                <Input
                  required
                  maxLength={200}
                  placeholder="Orbit Notes"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                What will it help people do?
                <Textarea
                  required
                  maxLength={10000}
                  rows={4}
                  placeholder="Turn a messy meeting into a clear action plan."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </>
          )}
          {step === 1 && (
            <>
              <label className="cursor-pointer rounded-2xl border-2 border-dashed border-violet-400 p-5 text-center focus-within:ring">
                {preview ? (
                  <img
                    alt="Cover preview"
                    src={preview}
                    className="aspect-video w-full rounded-xl object-cover"
                  />
                ) : (
                  <ImagePlus
                    className="mx-auto my-6 text-violet-500"
                    size={44}
                  />
                )}
                {cover ? "Change cover" : "Choose a cover image"}
                <input
                  type="file"
                  className="sr-only"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ""
                    if (!file) return
                    if (
                      file.size > 5242880 ||
                      !["image/jpeg", "image/png", "image/webp"].includes(
                        file.type,
                      )
                    )
                      return setError("Choose a PNG, JPEG or WebP up to 5 MB.")
                    setCover(file)
                    setError("")
                  }}
                />
              </label>
              <p className="text-sm text-muted-foreground">
                Optional · 16:9 works best. Covers have public URLs, even for
                drafts.
              </p>
              {cover && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCover(undefined)}
                >
                  Remove cover
                </Button>
              )}
            </>
          )}
          {step === 2 &&
            modes.map((item) => (
              <button
                type="button"
                key={item.value}
                onClick={() => {
                  setMode(item)
                  move(3)
                }}
                className="flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition hover:border-violet-500 hover:bg-violet-500/10"
              >
                <item.icon className="shrink-0 text-violet-500" />
                <span className="flex-1">
                  <strong>{item.title}</strong>
                  <span className="block text-sm text-muted-foreground">
                    {item.detail}
                  </span>
                </span>
                <ArrowRight size={18} />
              </button>
            ))}
          {step === 3 && (
            <>
              <label>
                Category
                <select
                  className="block h-10 w-full rounded-md border bg-background px-3"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {[
                    "Software",
                    "Courses",
                    "Templates",
                    "Graphics",
                    "E-books",
                    "Photography",
                    "Video",
                    "Audio",
                    "Marketing",
                    "Design",
                    "Other",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                {soon ? "Target price in USD (optional)" : "Price in USD"}
                <Input
                  type="number"
                  min={soon ? "0.01" : "0"}
                  max="9999999999.99"
                  required={!soon}
                  step="0.01"
                  placeholder={soon ? "Leave blank if undecided" : "0.00"}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </label>
              {soon ? (
                <ContactMethod
                  contactMethod={contactMethod}
                  setContactMethod={setContactMethod}
                />
              ) : (
                <label>
                  Product files {mode.value === "draft" && "(optional)"}
                  <Input
                    type="file"
                    multiple
                    required={mode.value === "active" && !files.length}
                    onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
                  />
                  <span className="block break-all text-sm">
                    {files.map((f) => f.name).join(", ")}
                  </span>
                </label>
              )}
            </>
          )}
          {step === 4 && (
            <>
              <LaunchCard
                title={title}
                description={description}
                category={category}
                cover={preview}
              />
              <p>
                {mode.title} ·{" "}
                {price
                  ? "$" + Number(price).toFixed(2) + " USD"
                  : "Price undecided"}{" "}
                {!soon && "· " + files.length + " private files"}
              </p>
              {soon && (
                <p>
                  Collect{" "}
                  {contactMethod === "phone"
                    ? "mobile numbers"
                    : contactMethod === "email"
                      ? "email addresses"
                      : "interest only"}{" "}
                  with each response.
                </p>
              )}
            </>
          )}
        </motion.fieldset>
        {error && (
          <p role="alert" className="mt-4 text-red-500">
            {error}
          </p>
        )}
        <div className="mt-8 flex justify-between gap-3">
          {step > 0 && (
            <Button
              disabled={busy}
              type="button"
              variant="ghost"
              onClick={() => move(step - 1)}
            >
              Back
            </Button>
          )}
          {step !== 2 && (
            <Button
              key={step}
              type="submit"
              disabled={busy}
              className="ml-auto rounded-full bg-violet-700 px-6 text-white hover:bg-violet-800"
            >
              {busy
                ? "Saving…"
                : step === 4
                  ? soon
                    ? "Launch Coming Soon"
                    : mode.title
                  : ["Add visuals", "Choose launch", "", "Reveal preview"][
                      step
                    ]}{" "}
              <ArrowRight className="ml-2 size-4" />
            </Button>
          )}
        </div>
      </form>
      {step === 0 && ideas.length > 0 && (
        <section className="mt-10 space-y-3">
          <h2 className="font-bold">Your Coming Soon results</h2>
          {ideas.map((i) => (
            <Link
              key={i.id}
              className="block break-words underline"
              href={"/launch/" + i.id}
            >
              {i.title}
            </Link>
          ))}
        </section>
      )}
    </main>
  )
}
