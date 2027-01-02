export function Chips({
  items,
  value,
  onChange,
  label,
}: {
  items: string[]
  value: string
  onChange: (s: string) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="chips">
      {items.map((t) => (
        <button type="button" aria-pressed={t === value} key={t} onClick={() => onChange(t)}>
          {t}
        </button>
      ))}
    </div>
  )
}
