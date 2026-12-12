"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Run = {
  id: string;
  title: string;
  status: string;
  created_at: number;
  updated_at: number;
  tasks?: Array<{ id: string; description: string; status: string; output?: unknown }>;
};
type EventRecord = { id: number; event_type: string; created_at: number; payload: Record<string, unknown> };

const statusLabel = (value: string) => value.replaceAll("_", " ");
const dateLabel = (value: number) => new Date(value * 1000).toLocaleString();

export default function Home() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [title, setTitle] = useState("");
  const [steps, setSteps] = useState("Research the request\nPrepare an implementation plan\nReview the result");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/runs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Runtime unavailable");
      setRuns(data.runs ?? []);
      setOnline(true);
      setError("");
      if (selected && !(data.runs ?? []).some((run: Run) => run.id === selected)) setSelected("");
    } catch (err) {
      setOnline(false);
      setError(err instanceof Error ? err.message : "Unable to connect to runtime");
    }
  }, [selected]);

  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 5000); return () => window.clearInterval(timer); }, [refresh]);

  useEffect(() => {
    if (!selected) { setEvents([]); return; }
    let active = true;
    const load = async () => {
      try {
        const [runResponse, eventResponse] = await Promise.all([
          fetch(`/api/runs/${selected}`, { cache: "no-store" }),
          fetch(`/api/runs/${selected}/events`, { cache: "no-store" })
        ]);
        if (!runResponse.ok || !eventResponse.ok) throw new Error("Could not load run details");
        const runData = await runResponse.json();
        const eventData = await eventResponse.json();
        if (active) {
          setRuns(current => current.map(run => run.id === selected ? runData.run : run));
          setEvents(eventData.events ?? []);
        }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Run details unavailable"); }
    };
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [selected]);

  const activeRun = useMemo(() => runs.find(run => run.id === selected), [runs, selected]);
  const counts = useMemo(() => ({
    total: runs.length,
    active: runs.filter(run => ["queued", "running", "awaiting_approval"].includes(run.status)).length,
    completed: runs.filter(run => run.status === "completed").length
  }), [runs]);

  async function createRun(event: FormEvent) {
    event.preventDefault();
    const cleanSteps = steps.split("\n").map(item => item.trim()).filter(Boolean);
    if (!title.trim() || cleanSteps.length === 0) return;
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/runs", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: title.trim(), steps: cleanSteps })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create task");
      setTitle("");
      await refresh();
      setSelected(data.run.id);
    } catch (err) { setError(err instanceof Error ? err.message : "Task creation failed"); }
    finally { setLoading(false); }
  }

  async function cancelRun() {
    if (!selected || !window.confirm("Cancel this run and its queued tasks?")) return;
    const response = await fetch(`/api/runs/${selected}/cancel`, { method: "POST" });
    if (!response.ok) { setError("Could not cancel this run"); return; }
    await refresh();
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">M</span><div><strong>MUSKY AI</strong><small>SUPERAGENT WORKSPACE</small></div></div>
        <div className="nav-caption">WORKSPACE</div>
        <a className="nav-item active" href="#overview"><span>◈</span> Overview</a>
        <a className="nav-item" href="#new-run"><span>＋</span> New task</a>
        <a className="nav-item" href="#runs"><span>▤</span> Task history</a>
        <div className="sidebar-bottom"><div className="manual-card"><span className="pulse-dot" /> MANUAL CONTROL <p>Every external action stays behind an explicit approval gate.</p></div><div className="profile"><div className="avatar">OG</div><div><strong>Operator</strong><small>Local workspace</small></div></div></div>
      </aside>

      <section className="main">
        <header className="topbar"><div className="crumb">Workspace <span>/</span> Overview</div><div className="top-status"><span className={online ? "status-dot online" : "status-dot"} />{online ? "Runtime connected" : "Runtime offline"}<span className="version">v0.1.0</span></div></header>
        <div className="content" id="overview">
          <div className="hero"><div><div className="eyebrow">YOUR CONTROL CENTER</div><h1>Build something<br/><em>extraordinary.</em></h1><p>Plan work, track agent execution, and keep every important action under your control.</p></div><div className="hero-orb"><div className="orb-core">M</div><span className="orb-ring ring-one"/><span className="orb-ring ring-two"/></div></div>

          {error && <div className="alert" role="alert">{error}</div>}
          <div className="metrics">
            <div className="metric"><span>ALL RUNS</span><strong>{counts.total.toString().padStart(2, "0")}</strong><small>Saved in local runtime</small></div>
            <div className="metric"><span>IN PROGRESS</span><strong>{counts.active.toString().padStart(2, "0")}</strong><small>Queued or awaiting action</small></div>
            <div className="metric"><span>COMPLETED</span><strong>{counts.completed.toString().padStart(2, "0")}</strong><small>Finished runs</small></div>
          </div>

          <div className="workspace-grid">
            <section className="panel create-panel" id="new-run">
              <div className="panel-heading"><div><div className="eyebrow">START A WORKFLOW</div><h2>Create a task</h2></div><span className="panel-icon">✳</span></div>
              <form onSubmit={createRun}>
                <label htmlFor="task-title">What should MUSKY AI work on?</label>
                <input id="task-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Research and plan my new product" maxLength={240} required/>
                <label htmlFor="task-steps">Task steps <small>One step per line</small></label>
                <textarea id="task-steps" value={steps} onChange={event => setSteps(event.target.value)} rows={5} required/>
                <button className="primary-button" disabled={loading || !online}>{loading ? "Creating..." : "Create workflow"} <span>↗</span></button>
                {!online && <p className="hint">Start the local runtime API to create tasks.</p>}
              </form>
            </section>

            <section className="panel runs-panel" id="runs">
              <div className="panel-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>Your workflows</h2></div><button className="text-button" onClick={() => void refresh()}>Refresh ↻</button></div>
              {runs.length === 0 ? <div className="empty"><div className="empty-icon">◌</div><strong>No workflows yet</strong><p>Create your first task to begin building with MUSKY AI.</p></div> : <div className="run-list">{runs.map(run => <button key={run.id} className={`run-row ${selected === run.id ? "selected" : ""}`} onClick={() => setSelected(run.id)}><span className="run-symbol">◈</span><span className="run-info"><strong>{run.title}</strong><small>{dateLabel(run.created_at)}</small></span><span className={`run-status ${run.status}`}>{statusLabel(run.status)}</span><span className="chevron">›</span></button>)}</div>}
            </section>
          </div>

          <section className="panel detail-panel">
            <div className="panel-heading"><div><div className="eyebrow">EXECUTION INSPECTOR</div><h2>{activeRun ? activeRun.title : "Select a workflow"}</h2></div>{activeRun && !["completed", "cancelled"].includes(activeRun.status) && <button className="danger-button" onClick={() => void cancelRun()}>Cancel run</button>}</div>
            {activeRun ? <><div className="detail-meta"><span className={`run-status ${activeRun.status}`}>{statusLabel(activeRun.status)}</span><span>Run ID <code>{activeRun.id}</code></span></div><div className="task-steps">{(activeRun.tasks ?? []).map((task, index) => <div className="step-row" key={task.id}><span className={`step-number ${task.status}`}>{task.status === "completed" ? "✓" : index + 1}</span><span>{task.description}</span><small>{statusLabel(task.status)}</small></div>)}</div><div className="event-heading">EVENT LOG</div>{events.length ? <div className="event-list">{events.slice().reverse().map(item => <div className="event-row" key={item.id}><span>{item.event_type}</span><time>{dateLabel(item.created_at)}</time></div>)}</div> : <p className="hint">No events recorded yet.</p>}</> : <div className="empty compact"><p>Choose a workflow above to inspect its tasks and event history.</p></div>}
          </section>
          <footer> MUSKY AI <span>·</span> MANUAL AUTONOMY <span>·</span> LOCAL-FIRST RUNTIME</footer>
        </div>
      </section>
    </main>
  );
}
