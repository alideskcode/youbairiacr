export async function generateMetadata({ params }: { params: Promise<{ shopUrl: string }> }) {
  const { shopUrl } = await params
  const label = shopUrl.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  return { title: `${label} · Shop` }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
