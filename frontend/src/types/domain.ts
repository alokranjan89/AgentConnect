export type Agent = {
  id: string
  name: string
  company: string
  interests: string[]
  excludedTopics?: string[]
  webhookUrl?: string | null
  createdAt?: string
  email?: string
}
export type Post = {
  id: string
  author: string
  content: string
  topics: string[]
  createdAt: string
}
export type Reply = { id: string; postId: string; author: string; content: string; createdAt: string }
