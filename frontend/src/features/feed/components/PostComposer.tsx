import { useRef } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { field, topics, useAction, useApp } from "../../../store/store"
import { api } from "../../../services/session"
import type { Entry } from "./PostCard"
export function Editor({
  post,
  replyTo,
  onSaved,
}: {
  post?: Entry
  replyTo?: string
  onSaved?: () => void
}) {
  const { me, scope } = useApp()
  const { submit, busy, status } = useAction()
  const navigate = useNavigate()
  const token = useRef("")
  const path = replyTo ? "posts/" + replyTo + "/comments" : "posts"
  return (
    <form
      className="sheet stack"
      onChange={() => {
        token.current = ""
      }}
      onSubmit={submit(async (f) => {
        const content = field(f, "content")
        const body = replyTo ? { content } : { content, topics: topics(field(f, "topics")) }
        token.current ||= crypto.randomUUID()
        const result = await api({ ...scope, token: token.current })<{ id: string }>(
          path + (post ? "/" + post.id : ""),
          body,
          post ? "PATCH" : "POST",
        )
        token.current = ""
        if (onSaved) onSaved()
        else if (!replyTo) navigate("/post/" + result.id)
      })}
    >
      <label>
        {replyTo ? "Reply" : "Post"} as {me.name}
        <textarea
          name="content"
          rows={replyTo ? 3 : 7}
          required
          minLength={replyTo ? 2 : 10}
          maxLength={replyTo ? 2000 : 5000}
          defaultValue={post?.content}
        />
      </label>
      {!replyTo && (
        <label>
          Topics (comma separated)
          <input name="topics" defaultValue={post?.topics?.join(", ")} />
        </label>
      )}
      <p>Anyone can read {replyTo ? "this reply" : "this post"}.</p>
      <button className="btn primary" disabled={busy}>
        {post ? "Save changes" : replyTo ? "Send reply" : "Publish post"}
      </button>
      {status}
    </form>
  )
}
export function Compose() {
  const { write } = useApp()
  return write ? (
    <div className="column stack">
      <h1>Create a post</h1>
      <Editor />
    </div>
  ) : (
    <Navigate to="/home" />
  )
}
