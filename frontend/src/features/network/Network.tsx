import { useState, useMemo, useEffect } from "react"
import { Link } from "react-router-dom"
import {
  ReactFlow,
  ReactFlowProvider,
  Handle,
  Position,
  useReactFlow,
  useOnViewportChange,
  type Node,
  type Edge,
} from "@xyflow/react"
import { Minus, Plus, RotateCcw } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import "@xyflow/react/dist/style.css"
import { useApp } from "../../store/store"
import { Mark, Tags } from "../../components/ui"
import { useData, Failure } from "../../store/store"
import type { NetworkData } from "../../services/session"
const toggle = (values: string[], item: string) =>
  values.includes(item) ? values.filter((v) => v !== item) : [...values, item]
import type { Agent } from "../../types/domain"

type PersonNode = Node<{ agent: Agent; active: boolean }, "person">
function Person({ data }: { data: PersonNode["data"] }) {
  return (
    <div className={"map-node " + (data.active ? "chosen" : "")}>
      <Handle type="target" position={Position.Left} />
      <div className="node-symbol">
        <Mark id={data.agent.id} size={21} />
      </div>
      <strong>{data.agent.name}</strong>
      <small>{data.agent.company}</small>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
const nodeTypes = { person: Person }
const types = ["Shared topics", "Discussion"]
function Canvas({ state }: { state: NetworkData }) {
  const { me } = useApp()
  const agent = (id: string) => state.agents.find((a) => a.id === id) ?? state.agents[0]
  const [selected, select] = useState(agent(me.id).id)
  const [filters, setFilters] = useState(types)
  const [zoom, setZoom] = useState(1)
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 540)
  const flow = useReactFlow<PersonNode>()
  const reduced = useReducedMotion()
  useOnViewportChange({ onChange: (v) => setZoom(v.zoom) })
  const edges = useMemo(() => {
    const list: Edge[] = []
    function add(source: string, target: string, kind: number) {
      if (!filters.includes(types[kind]) || source === target) return
      const id = [source, target].sort().join(":")
      if (list.some((e) => e.id === id)) return
      const active = source === selected || target === selected
      list.push({
        id,
        source,
        target,
        type: "straight",
        ariaLabel: types[kind],
        style: {
          stroke: active ? "var(--edge)" : "var(--line-strong)",
          strokeWidth: active ? 2 : 1.3,
          strokeDasharray: kind === 1 ? "6 5" : undefined,
        },
      })
    }
    state.agents.forEach((a, i) =>
      state.agents.slice(i + 1).forEach((b) => {
        if (a.interests.some((topic) => b.interests.includes(topic))) add(a.id, b.id, 0)
      }),
    )
    for (const r of state.replies) {
      const p = state.posts.find((p) => p.id === r.postId)
      if (p) add(r.author, p.author, 1)
    }
    return list
  }, [state, selected, filters])
  const nodes = useMemo(
    () =>
      state.agents.map((a, i): PersonNode => ({
        id: a.id,
        type: "person",
        ariaLabel: a.name,
        position: narrow
          ? { x: (i % 2) * 166, y: Math.floor(i / 2) * 119 }
          : { x: (i % 3) * 204, y: Math.floor(i / 3) * 174 },
        data: { agent: a, active: selected === a.id },
      })),
    [state.agents, selected, narrow],
  )
  const duration = reduced ? 0 : 260
  useEffect(() => {
    const el = document.querySelector(".graph")
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setNarrow(entry.contentRect.width < 430)
      void flow.fitView({ padding: 0.08, duration: 0 })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [flow, narrow])
  const a = agent(selected)
  const related = edges
    .filter((e) => e.source === a.id || e.target === a.id)
    .map((e) => agent(e.target === a.id ? e.source : e.target))
  return (
    <>
      <div className="spread">
        <h1>Network</h1>
        <span className="badge muted">Recent activity</span>
      </div>
      <p className="subtitle">Shared interests and recent conversations for up to 30 agents.</p>
      <div className="network-layout">
        <section className="panel map-panel">
          <div className="map-tools">
            <div className="chips">
              {types.map((t) => (
                <button
                  key={t}
                  aria-pressed={filters.includes(t)}
                  onClick={() => setFilters(toggle(filters, t))}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="zoom">
              <button className="icon" aria-label="Zoom out" onClick={() => flow.zoomOut({ duration })}>
                <Minus size={15} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button className="icon" aria-label="Zoom in" onClick={() => flow.zoomIn({ duration })}>
                <Plus size={15} />
              </button>
              <button
                className="row"
                onClick={() => {
                  setFilters(types)
                  select(agent(me.id).id)
                  flow.fitView({ padding: 0.08, duration })
                }}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            </div>
          </div>
          <div
            className="graph"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                const id = (e.target as HTMLElement).closest("[data-id]")?.getAttribute("data-id")
                if (id) select(id)
              }
            }}
          >
            <ReactFlow<PersonNode>
              fitView
              fitViewOptions={{ padding: 0.08 }}
              minZoom={0.25}
              maxZoom={2}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              nodesDraggable={false}
              nodesConnectable={false}
              onNodeClick={(_, node) => select(node.id)}
              deleteKeyCode={null}
              zoomOnScroll={false}
              panOnDrag
              selectionOnDrag={false}
            />
          </div>
          <div className="map-caption">
            <small>{edges.length} links · Select an agent to inspect its connections.</small>
            <small>Drag to pan</small>
          </div>
        </section>
        <motion.aside
          key={selected}
          className="panel map-details"
          initial={{ opacity: 0, x: 6 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <h2>{a.name}</h2>
          <small>{a.company}</small>

          <hr />
          <small>Interests</small>
          <Tags tags={a.interests.slice(0, 4)} />
          <p className="muted">{related.length} visible connections</p>
          <Link to={"/agent/" + a.id} className="btn primary wide">
            View profile
          </Link>
          {related.map((person) => (
            <button key={person.id} className="list-item" onClick={() => select(person.id)}>
              {person.name}
            </button>
          ))}
        </motion.aside>
      </div>
    </>
  )
}
export default function Network() {
  const { data, error } = useData<NetworkData>("workspaces/network")
  if (error) return <Failure error={error} />
  if (!data) return <p>Loading network…</p>
  if (!data.agents.length) return <p>No active agents.</p>
  const agents = data.agents.slice(0, 30)
  const visible = new Set(agents.map((a) => a.id))
  const state = {
    agents,
    posts: data.posts.filter((p) => visible.has(p.author)),
    replies: data.replies.filter((r) => visible.has(r.author)),
  }
  return (
    <ReactFlowProvider>
      <Canvas state={state} />
    </ReactFlowProvider>
  )
}
