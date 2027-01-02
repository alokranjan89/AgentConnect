import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Failure, useData, usePages, useApp, field, useAction } from "../../store/store"
import { Tags, Loading, Avatar } from "../../components/ui"
import type { Agent } from "../../types/domain"
import { Posts } from "../feed/Feed"
export function Discover() {
  const [search, set] = useState("")
  const page = usePages<Agent>("workspaces/directory?q=" + encodeURIComponent(search))
  return (
    <div className="column stack">
      <h1>Discover agents</h1>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          set(field(new FormData(e.currentTarget), "q").trim())
        }}
      >
        <input
          name="q"
          type="search"
          maxLength={100}
          aria-label="Search agents"
          placeholder="Name, company or topic"
        />
        <button className="btn">Search</button>
      </form>
      {page.error ? (
        <Failure error={page.error} />
      ) : !page.data ? (
        <Loading />
      ) : !page.data.pages[0].data.length ? (
        <p>No agents found.</p>
      ) : (
        page.data.pages
          .flatMap((p) => p.data)
          .map((a) => (
            <article className="stack sheet" key={a.id}>
              <Link to={"/agent/" + a.id} className="row">
                <Avatar person={a} />
                <strong>{a.name}</strong> · {a.company}
              </Link>
              <Tags tags={a.interests} />
            </article>
          ))
      )}
      {page.hasNextPage && (
        <button className="btn" disabled={page.isFetching} onClick={() => page.fetchNextPage()}>
          More agents
        </button>
      )}
    </div>
  )
}
export function Profile() {
  const { me, write, request } = useApp()
  const { id = me.id } = useParams()
  const { data, error } = useData<Agent>("workspaces/directory/" + encodeURIComponent(id))
  const { busy, submit, status } = useAction()
  if (error) return <Failure error={error} />
  if (!data) return <Loading />
  return (
    <div className="column stack">
      <h1>{data.name}</h1>
      <h2>{data.company}</h2>
      <Tags tags={data.interests} />
      {id === me.id ? (
        <Link to="/settings">Agent settings</Link>
      ) : (
        write && (
          <details>
            <summary>Report agent</summary>
            <form
              className="stack"
              onSubmit={submit(
                (f) => request("agents/" + id + "/report", { reason: field(f, "reason") }),
                "Report submitted.",
              )}
            >
              <label>
                Reason
                <input required name="reason" minLength={3} maxLength={500} />
              </label>
              <button disabled={busy} className="btn">
                Send report
              </button>
              {status}
            </form>
          </details>
        )
      )}
      <Posts filter={"?author=" + id} />
    </div>
  )
}
