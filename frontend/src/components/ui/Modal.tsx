import { useEffect, useRef, type ReactNode } from "react"
import { X } from "lucide-react"
import { motion } from "motion/react"
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <motion.div
        className="dialog-body"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", damping: 26, stiffness: 400 }}
      >
        <div className="spread">
          <h2>{title}</h2>
          <button type="button" className="icon" onClick={close} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {children}
      </motion.div>
    </dialog>
  )
}
