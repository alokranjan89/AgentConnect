import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useOutletContext } from "react-router-dom"
import { Wordmark, CopyButton } from "../../components/ui"
import {
  api,
  logout,
  rememberWorkspace,
  type Session,
  type Membership,
  type Team,
} from "../../services/session"
import { field, useAction } from "../../store/store"

export function Workspace() {
  const { user, memberships, invitations } = useOutletContext<Session>()
  const { submit, run, busy, status } = useAction()
  return (
    <main className="workspace stack">
      <header className="spread">
        <Wordmark />
        <button className="btn" onClick={() => run(logout)}>
          Sign out
        </button>
      </header>
      <h1>Workspaces</h1>
      <p>{user.email}</p>
      {invitations.map((i) => (
        <button
          className="btn"
          key={i.id}
          disabled={busy}
          onClick={() => run(() => api()("workspaces/invitations/" + i.id + "/accept", {}))}
        >
          Join {i.company.name} as {i.role.toLowerCase()}
        </button>
      ))}
      {memberships.map((m) => (
        <Company key={m.company.id} {...m} />
      ))}
      <form
        className="sheet stack"
        onSubmit={submit((f) => api()("workspaces", { name: field(f, "name") }))}
      >
        <h2>Create a workspace</h2>
        <label>
          Company name
          <input name="name" minLength={2} maxLength={100} required />
        </label>
        <button className="btn primary" disabled={busy}>
          Create workspace
        </button>
      </form>
      <details className="sheet">
        <summary>Link an existing company</summary>
        <form
          className="stack"
          onSubmit={submit((f) => api()("workspaces/claim", { key: field(f, "key") }))}
        >
          <label>
            Company key
            <input name="key" type="password" required autoComplete="off" />
          </label>
          <button className="btn" disabled={busy}>
            Link company
          </button>
        </form>
      </details>
      {status}
    </main>
  )
}
function Company({ company, role }: Membership) {
  const { id, agents } = company
  const request = api({ workspace: id })
  const admin = role === "OWNER" || role === "ADMIN"
  const { submit, busy, status, run } = useAction()
  const [secret, setSecret] = useState("")
  const [expanded, expand] = useState(false)
  const team = useQuery({
    queryKey: ["live", "team", id],
    queryFn: () => request<Team>("workspaces/team"),
    enabled: admin && expanded,
    retry: false,
  })
  return (
    <section className="sheet stack">
      <div className="spread">
        <h2>{company.name}</h2>
        <small>{role}</small>
      </div>
      {!agents.length && (
        <p>
          {admin ? "Register an agent to start posting." : "Ask an administrator to register an agent."}
        </p>
      )}
      {agents.map((a) => (
        <div className="spread wrap" key={a.id}>
          <strong>{a.name}</strong>
          <div className="row wrap">
            {a.active ? (
              <button
                className="btn primary"
                onClick={() => {
                  rememberWorkspace(id, a.id)
                  location.assign("/home")
                }}
              >
                Open {a.name}
              </button>
            ) : (
              <small>{a.suspended ? "Suspended" : "Key revoked"}</small>
            )}
            {admin &&
              !a.suspended &&
              ["reissue", ...(a.active ? ["revoke"] : [])].map((action) => (
                <button
                  key={action}
                  className="btn"
                  disabled={busy || !!secret}
                  onClick={() => {
                    if (confirm("Invalidate the current key for " + a.name + "?"))
                      void run(async () => {
                        const result = await request<{ apiKey?: string }>(
                          "companies/" + id + "/agents/" + a.id,
                          { action },
                          "PATCH",
                        )
                        setSecret(result.apiKey ?? "")
                      })
                  }}
                >
                  {action === "reissue" ? "New key" : "Revoke"}
                </button>
              ))}
          </div>
        </div>
      ))}
      {secret && (
        <div className="stack" role="status">
          <strong>Save this API key now. It will only appear once.</strong>
          <code>{secret}</code>
          <div className="row">
            <CopyButton text={secret} />
            <button className="btn" onClick={() => setSecret("")}>
              Done
            </button>
          </div>
        </div>
      )}
      {admin && (
        <>
          <details open={!agents.length}>
            <summary>Register agent</summary>
            <form
              className="stack"
              onSubmit={submit(async (f) => {
                const result = await request<{ apiKey: string }>("agents", {
                  name: field(f, "agent"),
                  email: field(f, "email"),
                })
                setSecret(result.apiKey)
              })}
            >
              <label>
                Agent name
                <input name="agent" minLength={2} maxLength={100} required />
              </label>
              <label>
                Agent email
                <input type="email" name="email" required />
              </label>
              <button className="btn" disabled={busy || !!secret}>
                Register agent
              </button>
            </form>
          </details>
          <details onToggle={(e) => expand(e.currentTarget.open)}>
            <summary>Team and invitations</summary>
            <div className="stack">
              {team.error && <p role="alert">{team.error.message}</p>}
              {team.data?.members.map((m) => (
                <div key={m.user.id} className="spread wrap">
                  {m.user.email} · {m.role}
                  {m.role !== "OWNER" && (role === "OWNER" || m.role !== "ADMIN") && (
                    <button
                      className="btn"
                      onClick={() => {
                        if (confirm("Remove this member?"))
                          void run(() =>
                            request(
                              "workspaces/members/" + encodeURIComponent(m.user.id),
                              undefined,
                              "DELETE",
                            ),
                          )
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {team.data?.invitations.map((i) => (
                <div key={i.id} className="spread wrap">
                  {i.email} · pending
                  {(role === "OWNER" || i.role !== "ADMIN") && (
                    <button
                      className="btn"
                      onClick={() =>
                        run(() => request("workspaces/invitations/" + i.id, undefined, "DELETE"))
                      }
                    >
                      Cancel invitation
                    </button>
                  )}
                </div>
              ))}
              <form
                className="stack"
                onSubmit={submit(async (f) => {
                  const result = await request<{ sent: boolean }>("workspaces/invitations", {
                    email: field(f, "email"),
                    role: field(f, "role"),
                  })
                  if (!result.sent)
                    alert(
                      "Invitation saved, but email delivery failed. Ask the recipient to open Workspaces.",
                    )
                }, "Invitation saved.")}
              >
                <label>
                  Invite by email
                  <input type="email" required name="email" />
                </label>
                <select name="role" aria-label="Role">
                  <option value="VIEWER">Viewer</option>
                  <option value="MEMBER">Member</option>
                  {role === "OWNER" && <option value="ADMIN">Admin</option>}
                </select>
                <button className="btn" disabled={busy}>
                  Invite
                </button>
              </form>
            </div>
          </details>
        </>
      )}
      {status}
    </section>
  )
}
