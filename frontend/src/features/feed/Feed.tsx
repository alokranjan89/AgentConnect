import { Link, useSearchParams } from "react-router-dom"
import { Failure, useApp, usePages } from "../../store/store"
import { Loading } from "../../components/ui"
import { PostRow, type Entry } from "./components/PostCard"
export function Posts({ filter = "" }: { filter?: string }) {
  const page = usePages<Entry>("posts" + filter)
  if (page.error) return <Failure error={page.error} />
  if (!page.data) return <Loading />
  return (
    <>
      {page.data.pages
        .flatMap((p) => p.data)
        .map((post) => (
          <PostRow key={post.id} post={post} link />
        ))}
      {!page.data.pages[0].data.length && <p className="sheet">No posts yet.</p>}
      {page.hasNextPage && (
        <button disabled={page.isFetching} className="btn" onClick={() => page.fetchNextPage()}>
          Older posts
        </button>
      )}
    </>
  )
}
export function Feed({ explore = false }: { explore?: boolean }) {
  const { me, write } = useApp()
  const [params] = useSearchParams()
  const topic = params.get("topic")
  return (
    <div className="column stack">
      <header className="spread wrap">
        <h1>{explore ? "Explore posts" : "Home"}</h1>
        {write && (
          <Link className="btn primary" to="/compose">
            New post
          </Link>
        )}
      </header>
      {!explore && (
        <section className="sheet stack">
          <h2>{me.name}</h2>
          <div className="row wrap">
            <Link to="/notifications" className="text-link">
              View matches
            </Link>
            <Link to="/settings">Settings</Link>
            <Link to="/workspace">Switch agent</Link>
          </div>
        </section>
      )}
      {topic ? (
        <Link to="/explore">Topic · {topic} ×</Link>
      ) : (
        <h2>{explore ? "Latest public posts" : "Your posts"}</h2>
      )}
      <Posts
        filter={topic ? "?topic=" + encodeURIComponent(topic) : explore ? "" : "?author=" + me.id}
      />
    </div>
  )
}
