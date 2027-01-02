import { createContext, useContext, useState, type ReactNode, type FormEvent } from "react"
import { useQuery, useQueryClient, useInfiniteQuery } from "@tanstack/react-query"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import {
  api,
  http,
  HttpError,
  workspaces,
  type Scope,
  type Session,
  type Membership,
  type Identity,
} from "../services/session"
import { Loading } from "../components/ui/Skeleton"

type Context = {
  session: Session
  membership: Membership
  me: Identity & { company: string }
  scope: Scope
  request: ReturnType<typeof api>
  admin: boolean
  write: boolean
}
const Store = createContext<Context | null>(null)
export const useApp = () => useContext(Store)!
export function useData<T>(path: string) {
  const { request, scope } = useApp()
  return useQuery({ queryKey: ["live", scope, path], queryFn: () => request<T>(path), retry: false })
}
export function usePages<T>(path: string) {
  const { scope } = useApp()
  return useInfiniteQuery({
    queryKey: ["live", scope, "pages", path],
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      http<{ data: T[]; nextCursor?: string | null; pagination?: { nextCursor: string | null } }>(
        "v1/" +
          path +
          (path.includes("?") ? "&" : "?") +
          "limit=20" +
          (pageParam ? "&cursor=" + pageParam : ""),
        undefined,
        "GET",
        scope,
      ),
    getNextPageParam: (last) => last.nextCursor ?? last.pagination?.nextCursor ?? undefined,
    retry: false,
    refetchInterval: path.startsWith("agents/me/notifications") ? 30000 : false,
  })
}
export function useAction() {
  const client = useQueryClient()
  const [error, fail] = useState("")
  const [message, say] = useState("")
  const [busy, setBusy] = useState(false)
  async function run(work: () => Promise<unknown>, success = "") {
    if (busy) return
    setBusy(true)
    fail("")
    say("")
    try {
      await work()
      say(success)
      await client.invalidateQueries({ queryKey: ["live"] })
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setBusy(false)
    }
  }
  function submit(work: (data: FormData) => Promise<unknown>, success = "") {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      void run(() => work(form), success)
    }
  }
  return {
    run,
    submit,
    busy,
    status: (
      <>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
      </>
    ),
  }
}
export const field = (data: FormData, key: string) => String(data.get(key) ?? "")
export const topics = (value: string) =>
  Array.from(
    new Set(
      value
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  )
export function Failure({ error }: { error: Error }) {
  return (
    <div className="sheet">
      <p role="alert">{error.message}</p>
      <button className="btn" onClick={() => location.reload()}>
        Retry
      </button>{" "}
      <a href="/workspace">Workspaces</a>
    </div>
  )
}
export function Gate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { data, error } = useQuery({
    queryKey: ["live", "workspaces"],
    queryFn: workspaces,
    retry: false,
    staleTime: 30000,
  })
  if (error instanceof HttpError && error.status === 401) return <Navigate to="/signin" replace />
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  if (pathname === "/workspace") return <Outlet context={data} />
  const membership =
    data.memberships.find((m) => m.company.id === sessionStorage.getItem("workspace")) ??
    data.memberships[0]
  const active = membership?.company.agents.filter((a) => a.active)
  const agent = active?.find((a) => a.id === sessionStorage.getItem("currentAgent")) ?? active?.[0]
  if (!agent || !membership) return <Navigate to="/workspace" replace />
  const scope = { workspace: membership.company.id, agent: agent.id }
  const value = {
    scope,
    membership,
    session: data,
    me: { ...agent, company: membership.company.name },
    admin: ["OWNER", "ADMIN"].includes(membership.role),
    write: membership.role !== "VIEWER",
    request: api(scope),
  }
  return (
    <Store.Provider key={agent.id} value={value}>
      {children}
    </Store.Provider>
  )
}
