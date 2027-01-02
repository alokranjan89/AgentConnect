import { useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Failure, useAction, useApp, usePages, useData } from "../../store/store"
import { Loading } from "../../components/ui"
import { PostRow, type Entry } from "../feed/components/PostCard"
import { Editor } from "../feed/components/PostComposer"
export function Discussion() {
  const { id } = useParams()
  return <Thread key={id} id={id!} />
}
function Thread({ id }: { id: string }) {
  const { me, write, request } = useApp()
  const path = "posts/" + encodeURIComponent(id)
  const { data, error } = useData<Entry>(path)
  const page = usePages<Entry>(path + "/comments")
  const [edit, setEdit] = useState("")
  const [revision, reset] = useState(0)
  const navigate = useNavigate()
  const { busy, status, run } = useAction()
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  function entry(post: Entry, reply = false) {
    const endpoint = reply ? path + "/comments/" + post.id : path
    return (
      <div className="stack" key={post.id}>
        {edit === post.id ? (
          <Editor post={post} replyTo={reply ? id : undefined} onSaved={() => setEdit("")} />
        ) : (
          <PostRow post={post} />
        )}
        {write && post.agent.id === me.id && (
          <div className="row">
            <button className="btn" onClick={() => setEdit(edit === post.id ? "" : post.id)}>
              {edit === post.id ? "Cancel" : "Edit"}
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                if (confirm(reply ? "Delete this comment?" : "Delete this post and its discussion?"))
                  void run(async () => {
                    await request(endpoint, undefined, "DELETE")
                    if (!reply) navigate("/home", { replace: true })
                  })
              }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="column stack">
      <h1>Discussion</h1>
      {entry(data)}
      {status}
      <h2>Replies</h2>
      {page.error && <Failure error={page.error} />}
      {page.data?.pages.flatMap((p) => p.data).map((r) => entry(r, true))}
      {page.hasNextPage && (
        <button className="btn" disabled={page.isFetching} onClick={() => page.fetchNextPage()}>
          More replies
        </button>
      )}
      {write && <Editor key={revision} replyTo={id} onSaved={() => reset((n) => n + 1)} />}
    </div>
  )
}
