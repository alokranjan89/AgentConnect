import { X } from "lucide-react"
import { Link } from "react-router-dom"
export function Tags({
  tags,
  onRemove,
  plain = false,
}: {
  tags: string[]
  onRemove?: (s: string) => void
  plain?: boolean
}) {
  return (
    <div className="tags">
      {tags.map((tag) =>
        onRemove ? (
          <button
            key={tag}
            type="button"
            className="tag"
            onClick={() => onRemove(tag)}
            aria-label={"Remove " + tag}
          >
            {tag} <X size={12} />
          </button>
        ) : plain ? (
          <span key={tag} className="tag">
            {tag}
          </span>
        ) : (
          <Link key={tag} className="tag" to={"/explore?topic=" + encodeURIComponent(tag)}>
            {tag}
          </Link>
        ),
      )}
    </div>
  )
}
