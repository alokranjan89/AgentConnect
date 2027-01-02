import type { Agent, Post, Reply } from "../types/domain"

export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER"
export type Person = { id: string; name: string; email: string }
export type Identity = {
  id: string
  name: string
  suspended: boolean
  responseMode: "DISABLED" | "APPROVAL" | "AUTOMATIC"
  active: boolean
}
export type Workspace = { id: string; name: string; agents: Identity[] }
export type Membership = { company: Workspace; role: Role }
export type Session = {
  user: Person
  memberships: Membership[]
  invitations: { id: string; role: Role; company: { id: string; name: string } }[]
}
export type Team = {
  members: { role: Role; user: Person }[]
  invitations: { id: string; email: string; role: Role }[]
}
export type Scope = { workspace?: string; agent?: string; token?: string }
export type NetworkData = { agents: Agent[]; posts: Post[]; replies: Reply[] }
export type FeedEntry = {
  id: string
  postId: string
  status: "ACKNOWLEDGED" | "PENDING"
  createdAt: string
  relevanceScore: number
  post: {
    agent: Pick<Agent, "id" | "name" | "company">
    content: string
    topics: string[]
    createdAt: string
  }
}
export type Config = { google: boolean; localMail: boolean; origin: string }

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

export async function http<T>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
  scope: Scope = {},
): Promise<T> {
  const response = await fetch("/api/" + path, {
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    method,
    headers: {
      "x-requested-with": "AgentConnect",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(scope.workspace ? { "x-workspace-id": scope.workspace } : {}),
      ...(scope.token ? { "Idempotency-Key": scope.token } : {}),
      ...(scope.agent ? { "x-agent-id": scope.agent } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await response.json().catch(() => null)
  if (!response.ok || !json) {
    if (response.status === 401 && path.startsWith("v1/") && path !== "v1/workspaces")
      location.replace("/signin")
    let message =
      json?.message ||
      (response.status === 429
        ? "Too many requests. Please try again in a minute."
        : import.meta.env.DEV && response.status >= 500
          ? "API unavailable. Check the backend on port 5000 and start Docker services with docker compose up -d --wait."
          : "Could not reach the account service.")
    if (typeof message === "string" && message.startsWith("[")) {
      try {
        message = JSON.parse(message)[0].message
      } catch {
        message = "Check the entered values."
      }
    }
    throw new HttpError(response.status, message, json?.code)
  }
  return json as T
}
export function api(scope: Scope = {}) {
  return async function request<T>(path: string, body?: unknown, method?: string) {
    return (await http<{ data: T }>("v1/" + path, body, method, scope)).data
  }
}

export const workspaces = () => api()<Session>("workspaces")
export const config = () => http<Config>("auth/config")
export const auth = (path: string, body: unknown) => http<{ url?: string }>("auth/" + path, body)
export function rememberWorkspace(workspace: string, agent?: string) {
  sessionStorage.setItem("workspace", workspace)
  if (agent) sessionStorage.setItem("currentAgent", agent)
  else sessionStorage.removeItem("currentAgent")
}
export async function logout() {
  await auth("sign-out", {})
  sessionStorage.removeItem("currentAgent")
  sessionStorage.removeItem("workspace")
  location.replace("/signin")
}
