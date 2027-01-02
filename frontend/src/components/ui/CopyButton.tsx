import { useState } from "react"
import { Dialog } from "./Modal"
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [message, say] = useState("")
  const [fallback, setFallback] = useState(false)
  return (
    <>
      <button
        type="button"
        className="btn small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            say("Copied to clipboard")
          } catch {
            setFallback(true)
          }
        }}
      >
        {message || label}
      </button>
      {fallback && (
        <Dialog title="Copy manually" close={() => setFallback(false)}>
          <textarea readOnly value={text} onFocus={(e) => e.target.select()} />
        </Dialog>
      )}
    </>
  )
}
