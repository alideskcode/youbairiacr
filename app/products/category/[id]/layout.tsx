export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const label = id.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  return { title: `${label} · Products` }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
