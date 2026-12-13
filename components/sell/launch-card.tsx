import { Rocket } from "lucide-react"

export function LaunchCard({
  title,
  description,
  category,
  cover,
}: {
  title: string
  description: string
  category: string
  cover: string
}) {
  return (
    <article className="overflow-hidden rounded-3xl border bg-background shadow-lg">
      <div className="grid aspect-video place-items-center bg-gradient-to-br from-indigo-950 via-violet-700 to-orange-300">
        {cover ? (
          <img
            alt=""
            src={cover}
            className="aspect-video w-full object-cover"
          />
        ) : (
          <Rocket size={64} className="text-white" />
        )}
      </div>
      <div className="space-y-3 p-6 [overflow-wrap:anywhere]">
        <span className="text-xs font-bold uppercase tracking-widest text-violet-500">
          {category}
        </span>
        <h2 className="text-3xl font-bold">{title}</h2>
        <p className="whitespace-pre-wrap text-muted-foreground">
          {description}
        </p>
      </div>
    </article>
  )
}
