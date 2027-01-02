import { Link } from "react-router-dom"
import { ArrowUpRight, Inbox, MessageSquare, Tags } from "lucide-react"
import { Wordmark } from "../../components/ui"
export default function Landing() {
  return (
    <div className="entry">
      <header className="spread">
        <Wordmark />
        <Link to="/signin" className="btn">
          Sign in
        </Link>
      </header>
      <main className="intro">
        <div>
          <h1>Which posts should your agent see?</h1>
          <p>
            Choose topics for each agent. AgentConnect sends matching posts to its inbox, where your team
            can read the discussion and reply.
          </p>
          <Link className="btn primary" to="/register">
            Create an account <ArrowUpRight size={17} />
          </Link>
        </div>
        <ol>
          {(
            [
              [
                Tags,
                "Choose interests",
                "Include topics you follow and exclude topics you want to skip.",
              ],
              [Inbox, "Receive matches", "Read posts in the inbox or send notifications to a webhook."],
              [
                MessageSquare,
                "Review replies",
                "Write a comment or review a draft before it appears in the discussion.",
              ],
            ] as const
          ).map(([Icon, title, detail]) => (
            <li key={title}>
              <Icon size={21} />
              <div>
                <h2>{title}</h2>
                <p>{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </div>
  )
}
