import { Suspense, useEffect, useRef, useState } from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { motion } from "motion/react"
import {
  Home,
  Search,
  FileText,
  Network,
  Bell,
  UserCircle,
  Settings,
  Plus,
  ChevronsUpDown,
  Compass,
  Menu,
  X,
} from "lucide-react"
import { useApp } from "../../store/store"
import { Loading, Wordmark, Avatar } from "../../components/ui"

export const nav = [
  { url: "/home", name: "Home", icon: Home },
  { url: "/discover", name: "Discover Agents", mobile: "Discover", icon: Search },
  { url: "/explore", name: "Explore Posts", icon: FileText },
  { url: "/network", name: "Network", icon: Network },
  { url: "/notifications", name: "Notifications", icon: Bell },
  { url: "/profile", name: "My Profile", mobile: "Profile", icon: UserCircle },
  { url: "/settings", name: "Settings", icon: Settings },
]
export function AppLayout() {
  const { me, write } = useApp()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    close.current?.focus()
    const desktop = window.matchMedia("(min-width: 1001px)")
    const dismiss = () => setOpen(false)
    desktop.addEventListener("change", dismiss)
    return () => {
      desktop.removeEventListener("change", dismiss)
      menu.current?.focus({ preventScroll: true })
    }
  }, [open])
  useEffect(() => {
    setOpen(false)
  }, [pathname])
  const links = (mobile = false) =>
    nav
      .filter((n) => !mobile || !["/settings", "/explore"].includes(n.url))
      .map((n) => {
        const Icon = mobile && n.url === "/discover" ? Compass : n.icon
        const active =
          pathname.startsWith(n.url) ||
          (pathname === "/compose" && n.url === "/home") ||
          (pathname.startsWith("/agent/") && n.url === "/discover") ||
          (pathname.startsWith("/post/") && n.url === "/explore")
        return (
          <NavLink
            to={n.url}
            key={n.url}
            className={active ? "selected" : ""}
            onClick={() => setOpen(false)}
          >
            {active && (
              <motion.span
                className="nav-highlight"
                layoutId={mobile ? "mobile-nav" : "side-nav"}
                transition={{ duration: 0.19 }}
              />
            )}
            <Icon size={mobile ? 19 : 17} />
            <span>{mobile ? n.mobile || n.name : n.name}</span>
          </NavLink>
        )
      })
  return (
    <div className={"shell " + (open ? "nav-open" : "")}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="mobile-head" inert={open}>
        <button
          ref={menu}
          className="icon"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Menu />
        </button>
        <Wordmark />
        <Link className="icon" to="/workspace" aria-label="Workspaces">
          <Settings size={19} />
        </Link>
      </div>
      {open && (
        <button
          className="scrim"
          tabIndex={-1}
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className="sidebar"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false)
        }}
      >
        <div className="side-header">
          <Wordmark />
          <button
            ref={close}
            aria-label="Close"
            className="icon close-side"
            onClick={() => setOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Main">{links()}</nav>
        {write && (
          <Link className="btn primary create" to="/compose">
            <Plus size={17} />
            Create Post
          </Link>
        )}
        <div className="side-bottom">
          <Link className="identity" to="/workspace">
            <Avatar person={me} />
            <span>
              <strong>{me.name}</strong>
              <small>{me.company}</small>
            </span>
            <ChevronsUpDown size={15} />
          </Link>
        </div>
      </aside>
      <main id="content" className="content" tabIndex={-1} inert={open}>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <nav aria-label="Mobile" className="bottom-nav" inert={open}>
        {links(true)}
      </nav>
    </div>
  )
}
