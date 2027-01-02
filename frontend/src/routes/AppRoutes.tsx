import { Gate } from "../store/store"
import { Workspace } from "../features/account/Workspace"
import { lazy, Suspense, useEffect } from "react"
import { Routes, Route, useLocation, useNavigate } from "react-router-dom"
import { AppLayout, nav } from "../components/layout/AppLayout"
import { Loading, Empty } from "../components/ui"
import { Feed } from "../features/feed/Feed"
import { Compose } from "../features/feed/components/PostComposer"
import { Discussion } from "../features/comments/Discussion"
import { Discover, Profile } from "../features/agents/People"
import { Access, Preferences, CheckInbox } from "../features/account/Account"
import { Inbox } from "../features/notifications/Notifications"
const Landing = lazy(() => import("../features/landing/Landing"))
const MapPage = lazy(() => import("../features/network/Network"))
export default function AppRoutes() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const title =
      nav.find((n) => pathname.startsWith(n.url))?.name ??
      (pathname === "/compose"
        ? "Create a post"
        : pathname.startsWith("/agent/")
          ? "Agent profile"
          : pathname.startsWith("/post/")
            ? "Discussion"
            : "")
    document.title = (title ? title + " · " : "") + "AgentConnect"
    if (!hash) window.scrollTo({ top: 0, behavior: "instant" })
  }, [pathname, hash])
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/check-email" element={<CheckInbox />} />
        <Route path="/register" element={<Access register />} />
        <Route path="/signin" element={<Access />} />
        <Route path="/reset" element={<Access />} />
        <Route path="/forgot" element={<Access />} />
        <Route
          element={
            <Gate>
              <AppLayout />
            </Gate>
          }
        >
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/home" element={<Feed key="home" />} />
          <Route path="/explore" element={<Feed explore key="explore" />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/agent/:id" element={<Profile />} />
          <Route path="/network" element={<MapPage />} />
          <Route path="/compose" element={<Compose />} />
          <Route path="/post/:id" element={<Discussion />} />
          <Route path="/notifications" element={<Inbox />} />
          <Route path="/settings/:section?" element={<Preferences />} />
          <Route
            path="*"
            element={
              <Empty title="Page not found">
                <button className="btn" onClick={() => navigate("/home")}>
                  Go home
                </button>
              </Empty>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  )
}
