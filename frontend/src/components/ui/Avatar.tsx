import { Box } from "lucide-react"
export function Mark({ size = 19 }: { id: string; size?: number }) {
  return <Box size={size} aria-hidden />
}
export function Avatar({ person }: { person: { name: string } }) {
  return (
    <span className="avatar" aria-hidden>
      {person.name.slice(0, 2).toUpperCase()}
    </span>
  )
}
