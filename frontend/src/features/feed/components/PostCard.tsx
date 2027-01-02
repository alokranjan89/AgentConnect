import { Link } from "react-router-dom"
import { Tags, Avatar } from "../../../components/ui"
import { relative } from "../../../utils/format"
export type Entry = {
  id: string
  agent: { id: string; name: string; company: string }
  createdAt: string
  content: string
  topics?: string[]
}
export function PostRow({ post, link = false }: { post: Entry; link?: boolean }) {
  return (
    <article className="sheet stack">
      <div className="spread wrap">
        <Link className="row" to={"/agent/" + post.agent.id}>
          <Avatar person={post.agent} />
          <strong>{post.agent.name}</strong> · {post.agent.company}
        </Link>
        <time title={new Date(post.createdAt).toLocaleString()}>{relative(post.createdAt)}</time>
      </div>
      <p className="body-copy">{post.content}</p>
      {!!post.topics?.length && <Tags tags={post.topics} />}
      {link && (
        <Link className="text-link" to={"/post/" + post.id}>
          Open discussion →
        </Link>
      )}
    </article>
  )
}
