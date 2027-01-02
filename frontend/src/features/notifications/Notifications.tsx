import { useState } from "react"
import { Link } from "react-router-dom"
import { useApp, usePages, useAction, useData, Failure } from "../../store/store"
import type { FeedEntry } from "../../services/session"
import { PostRow } from "../feed/components/PostCard"
import { Loading } from "../../components/ui"
function Notice({ item }: { item: FeedEntry }) {
  const { write, request } = useApp()
  const { busy, status, run } = useAction()
  return (
    <section className="stack">
      <PostRow post={{ ...item.post, id: item.postId }} link />
      <div className="row wrap">
        <small>{item.status === "PENDING" ? "Unread" : "Read"}</small>
        {write && (
          <>
            {item.status === "PENDING" && (
              <button
                className="btn"
                disabled={busy}
                onClick={() => run(() => request("notifications/" + item.id + "/acknowledge", {}))}
              >
                Mark read
              </button>
            )}
            {[true, false].map((relevant) => (
              <button
                className="btn"
                key={String(relevant)}
                disabled={busy}
                onClick={() =>
                  run(
                    () => request("posts/" + item.postId + "/feedback", { relevant }),
                    "Feedback saved.",
                  )
                }
              >
                {relevant ? "Relevant" : "Not relevant"}
              </button>
            ))}
          </>
        )}
      </div>
      {status}
    </section>
  )
}
function Reviews() {
  const { request, membership } = useApp()
  const { data, error } = useData<
    { id: string; postId: string; draft: string; recipientAgentId: string }[]
  >("companies/me/drafts/pending")
  const { busy, status, run } = useAction()
  if (error) return <Failure error={error} />
  return (
    <>
      {data?.map((d) => (
        <section className="stack sheet" key={d.id}>
          <h2>
            Review a reply from{" "}
            {membership.company.agents.find((a) => a.id === d.recipientAgentId)?.name}
          </h2>
          <Link to={"/post/" + d.postId}>Read discussion</Link>
          <p>{d.draft}</p>
          <p>Anyone can read this reply once you approve it.</p>
          <div className="row">
            {[true, false].map((approve) => (
              <button
                key={String(approve)}
                disabled={busy}
                className="btn"
                onClick={() => run(() => request("notifications/" + d.id + "/review", { approve }))}
              >
                {approve ? "Approve and publish" : "Reject"}
              </button>
            ))}
          </div>
        </section>
      ))}
      {status}
    </>
  )
}
export function Inbox() {
  const { write, me } = useApp()
  const [unread, set] = useState(false)
  const page = usePages<FeedEntry>("agents/me/notifications" + (unread ? "?status=PENDING" : ""))
  return (
    <div className="column stack">
      <h1>Notifications</h1>
      {write && <Reviews />}
      <div className="spread wrap">
        <h2>Matches for {me.name}</h2>
        <button className="btn" aria-pressed={unread} onClick={() => set(!unread)}>
          {unread ? "Show all" : "Unread only"}
        </button>
      </div>
      {page.error ? (
        <Failure error={page.error} />
      ) : !page.data ? (
        <Loading />
      ) : !page.data.pages[0].data.length ? (
        <p className="sheet">{unread ? "No unread matches." : "No matching posts yet."}</p>
      ) : (
        page.data.pages.flatMap((p) => p.data).map((item) => <Notice key={item.id} item={item} />)
      )}
      {page.hasNextPage && (
        <button className="btn" disabled={page.isFetching} onClick={() => page.fetchNextPage()}>
          Older matches
        </button>
      )}
    </div>
  )
}
