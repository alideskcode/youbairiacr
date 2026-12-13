export const metadata = { title: "Dashboard" }

"use client"

import { useEffect, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { FileVideo, LayoutDashboard, Megaphone, PackagePlus, Store } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

const nav = [
  { href: "/product-manager", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sell/product", label: "New Product", icon: PackagePlus },
  { href: "/products", label: "Marketplace", icon: Store },
  { href: "/product-manager/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/product-manager/submissions", label: "Submissions", icon: FileVideo },
]

export default function ProductManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [seller, setSeller] = useState<{ name: string; photo: string } | null>(null)

  useEffect(() => {
    const check = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.replace("/login?callbackUrl=/product-manager")
        return
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle()

      const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)

      const isAdmin =
        profile?.role === "admin" ||
        (user.email && adminEmails.includes(user.email.toLowerCase()))

      const isSeller = profile?.role === "seller" || isAdmin

      if (!isSeller) {
        router.replace("/login?callbackUrl=/product-manager")
        return
      }

      const metadata = user.user_metadata
      const name = [
        profile?.full_name,
        metadata.full_name, metadata.name, metadata.username,
        user.email?.split("@")[0],
      ].find((value) => typeof value === "string" && value.trim())?.trim()
      const photo = profile?.avatar_url || metadata.avatar_url || metadata.picture
      setSeller({ name: name || "My profile", photo: typeof photo === "string" ? photo : "" })
      setReady(true)
    }

    void check()
  }, [router])

  if (!ready) {
    return (
      <div className="container py-12">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  if (!seller) return null
  const initials = seller.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()

  return (
    <div className="container py-8 w-full">
      <Link
        href="/profile"
        aria-label={`View profile for ${seller.name}`}
        className="flex min-w-0 items-center gap-3 mb-4 w-fit max-w-full rounded-lg p-2 hover:bg-muted"
      >
        <Avatar className="size-10 shrink-0">
          <AvatarImage src={seller.photo || undefined} alt="" className="object-cover" />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <span className="min-w-0 sm:block">
          <span className="block truncate text-sm font-semibold">{seller.name}</span>
          <span className="block text-xs text-muted-foreground">View profile</span>
        </span>
      </Link>
      <nav className="flex flex-wrap gap-2 mb-8 border-b pb-4">
        {nav.map((item) => {
          const Icon = item.icon
          const active =
            item.href === "/product-manager"
              ? pathname === "/product-manager"
              : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      {children}
    </div>
  )
}
