export function relative(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000))
  if (!minutes) return "Just now"
  if (minutes < 60) return minutes + " min ago"
  if (minutes < 1440) return Math.floor(minutes / 60) + " hr ago"
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}
