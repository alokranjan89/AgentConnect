import { Box } from "lucide-react"
import { Link } from "react-router-dom"
export function Wordmark() {
  return (
    <Link to="/" className="brand">
      <Box size={21} strokeWidth={1.8} />
      AgentConnect
    </Link>
  )
}
