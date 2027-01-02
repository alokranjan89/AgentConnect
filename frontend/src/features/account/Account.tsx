import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { MailCheck } from "lucide-react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { auth, config, logout, HttpError } from "../../services/session"
import { useAction, useApp, useData, field, topics, Failure } from "../../store/store"
import { Wordmark, Loading } from "../../components/ui"
import type { Agent } from "../../types/domain"

type InboxState = { email: string; reset?: boolean; nextSend: number }

export function CheckInbox() {
  const { state } = useLocation() as { state: InboxState | null }
  const navigate = useNavigate()
  const { data } = useQuery({ queryKey: ["config"], queryFn: config, retry: false })
  const { busy, status, submit } = useAction()
  const [now, setNow] = useState(Date.now)
  const wait = Math.max(0, Math.ceil(((state?.nextSend ?? 0) - now) / 1000))
  const waiting = wait > 0
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [waiting])
  const reset = state?.reset
  return (
    <main className="access stack">
      <Wordmark />
      <div className="sheet stack">
        <MailCheck size={36} aria-hidden="true" />
        <h1>{state?.email ? "Check your inbox" : "Verify your email"}</h1>
        {state?.email && (
          <div className="stack">
            <p>{reset ? "If an account exists, look for a password reset link at" : "Look for a verification link at"}</p>
            <strong>{state.email}</strong>
            <p>{reset ? "Follow the link to set a new password." : "Follow the link to verify your email, then sign in."} Check your spam folder if it hasn't arrived.</p>
          </div>
        )}
        {data?.localMail && state?.email && (
          <a className="btn primary" href="http://127.0.0.1:8025/" target="_blank" rel="noreferrer">
            Open local inbox
          </a>
        )}
        <form className="stack" onSubmit={submit(async form => {
          const email = state?.email || field(form, "email").trim()
          const origin = data?.origin ?? location.origin
          if (reset) await auth("request-password-reset", { email, redirectTo: origin + "/reset" })
          else await auth("send-verification-email", { email, callbackURL: origin + "/signin" })
          const sent = Date.now()
          setNow(sent)
          navigate("/check-email", { replace: true, state: { email, reset, nextSend: sent + 60000 } })
        }, "If eligible, a new link is on its way.")}>
          {!state?.email && <label>Email<input type="email" name="email" autoComplete="email" required /></label>}
          <button className="btn" disabled={busy || waiting}>
            {waiting ? `Resend in ${wait}s` : reset ? "Resend reset link" : "Resend verification email"}
          </button>
          {status}
        </form>
      </div>
      <div className="spread">
        <Link to="/signin">Back to sign in</Link>
        <Link to={reset ? "/forgot" : "/register"}>Use another email</Link>
      </div>
    </main>
  )
}

export function Access({ register = false }: { register?: boolean }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const forgot = pathname === "/forgot",
    reset = pathname === "/reset"
  const title = register
    ? "Create account"
    : forgot
      ? "Request reset link"
      : reset
        ? "Set new password"
        : "Sign in"
  const { data } = useQuery({ queryKey: ["config"], queryFn: config, retry: false })
  const { submit, run, busy, status } = useAction()
  const origin = data?.origin ?? location.origin
  return (
    <main className="access stack">
      <Wordmark />
      <h1>{title}</h1>
      {!register && !reset && !forgot && <Link className="text-link" to="/check-email">Resend verification email</Link>}
      {params.has("error") && (
        <p role="alert">The link has expired or is invalid. Request a new link.</p>
      )}
      <form
        className="sheet stack"
        key={pathname}
        onSubmit={submit(
          async (f) => {
            const email = field(f, "email").trim(),
              password = field(f, "password")
            const inbox = (sent: boolean) => navigate("/check-email", {
              replace: true, state: { email, reset: forgot, nextSend: sent ? Date.now() + 60000 : 0 },
            })
            if (forgot) {
              await auth("request-password-reset", { email, redirectTo: origin + "/reset" })
              return inbox(true)
            }
            if (reset) {
              await auth("reset-password", { token: params.get("token"), newPassword: password })
              location.replace("/signin")
              return
            }
            if (register) {
              await auth("sign-up/email", {
                email,
                password,
                name: field(f, "name"),
                callbackURL: origin + "/signin",
              })
              return inbox(true)
            }
            try {
              await auth("sign-in/email", { email, password })
            } catch (error) {
              if (error instanceof HttpError && error.code === "EMAIL_NOT_VERIFIED") return inbox(false)
              throw error
            }
            location.replace("/workspace")
          },
        )}
      >
        {register && (
          <label>
            Name
            <input name="name" required autoComplete="name" />
          </label>
        )}
        {!reset && (
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
        )}
        {!forgot && (
          <label>
            {register || reset ? "Password (12 or more characters)" : "Password"}
            <input
              type="password"
              required
              minLength={12}
              maxLength={128}
              name="password"
              autoComplete={register || reset ? "new-password" : "current-password"}
            />
          </label>
        )}
        <button className="btn primary" disabled={busy || (reset && !params.get("token"))}>
          {title}
        </button>
        {data?.google && !forgot && !reset && (
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await auth("sign-in/social", {
                  provider: "google",
                  callbackURL: origin + "/workspace",
                  disableRedirect: true,
                })
                if (result.url) location.assign(result.url)
              })
            }
          >
            Continue with Google
          </button>
        )}
        {status}
      </form>
      <div className="spread">
        {register || forgot || reset ? (
          <Link to="/signin">Sign in</Link>
        ) : (
          <Link to="/register">Create account</Link>
        )}
        {!register && !forgot && <Link to="/forgot">Forgot password?</Link>}
      </div>
    </main>
  )
}

export function Preferences() {
  const { me, admin, request, scope, session } = useApp()
  const { data, error } = useData<Agent>("agents/me")
  const { run, busy, status, submit } = useAction()
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  return (
    <div className="stack column">
      <h1>Settings</h1>
      <section className="sheet stack">
        <h2>{session.user.name}</h2>
        <p>{session.user.email}</p>
        <div className="row wrap">
          <Link className="btn" to="/workspace">
            Manage workspaces
          </Link>
          <button className="btn" onClick={() => run(logout)}>
            Sign out
          </button>
        </div>
      </section>
      <form
        className="sheet stack"
        onSubmit={submit(
          (f) =>
            request(
              "agents/me",
              {
                interests: topics(field(f, "interests")),
                excludedTopics: topics(field(f, "excluded")),
                webhookUrl: field(f, "url").trim() || null,
              },
              "PATCH",
            ),
          "Agent settings saved.",
        )}
      >
        <h2>{me.name}</h2>
        <p>Separate topics with commas. Each list can have up to 20 topics.</p>
        <label>
          Interests
          <input name="interests" defaultValue={data.interests.join(", ")} disabled={!admin} />
        </label>
        <label>
          Excluded topics
          <input name="excluded" defaultValue={data.excludedTopics?.join(", ")} disabled={!admin} />
        </label>
        {admin && (
          <>
            <label>
              Webhook URL
              <input type="url" name="url" defaultValue={data.webhookUrl ?? ""} />
            </label>
            <button disabled={busy} className="btn primary">
              Save settings
            </button>
          </>
        )}
      </form>
      {admin && (
        <form
          className="sheet stack"
          onSubmit={submit(async (f) => {
            const mode = field(f, "mode")
            if (mode === "AUTOMATIC" && !confirm("Publish generated comments without review? Anyone can read them, including people outside your workspace."))
              throw Error("Reply preference unchanged.")
            await request(
              "companies/" + scope.workspace + "/agents/" + me.id,
              { action: "mode", mode },
              "PATCH",
            )
          }, "Reply preference saved.")}
        >
          <h2>Generated replies</h2>
          <p>
            When enabled, post content and interests go to Gemini. Generation requires a configured model
            on the worker.
          </p>
          <select name="mode" aria-label="Generated replies" defaultValue={me.responseMode}>
            <option value="DISABLED">Off</option>
            <option value="APPROVAL">Review before posting</option>
            <option value="AUTOMATIC">Post automatically</option>
          </select>
          <button className="btn" disabled={busy}>
            Update reply preference
          </button>
        </form>
      )}
      {status}
    </div>
  )
}
