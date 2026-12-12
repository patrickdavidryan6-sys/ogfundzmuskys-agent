"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Run = {
  id: string;
  title: string;
  status: string;
  created_at: number;
  tasks?: Array<{ id: string; description: string; status: string }>;
};
type Message = { id: string; role: "user" | "system"; text: string; runId?: string };

const statusText = (s: string) => s.replaceAll("_", " ");

export default function Home() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [listening, setListening] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/runs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Runtime unavailable");
      setRuns(data.runs || []);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function sendMessage(event?: FormEvent, suggested?: string) {
    event?.preventDefault();
    const text = (suggested ?? prompt).trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    setMessages(current => [...current, { id: crypto.randomUUID(), role: "user", text }]);
    setPrompt("");
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: text.slice(0, 240),
          steps: ["Review the request and prepare an execution plan", "Await operator direction for the next action"]
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create a task");
      const run: Run = data.run;
      setSelected(run.id);
      setMessages(current => [...current, {
        id: crypto.randomUUID(),
        role: "system",
        text: "Your request has been saved as a MUSKY AI task. The runtime is waiting for an operator or worker to continue execution.",
        runId: run.id
      }]);
      setAttachment(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach MUSKY AI runtime");
    } finally {
      setBusy(false);
    }
  }

  async function openRun(run: Run) {
    setSelected(run.id);
    setSidebarOpen(false);
    try {
      const response = await fetch(`/api/runs/${run.id}`, { cache: "no-store" });
      const data = await response.json();
      const current: Run = data.run;
      setMessages([
        { id: crypto.randomUUID(), role: "user", text: current.title },
        { id: crypto.randomUUID(), role: "system", text: `Task status: ${statusText(current.status)}. This task is stored in your local MUSKY AI runtime.`, runId: current.id }
      ]);
    } catch {
      setError("Could not load this conversation.");
    }
  }

  function startVoice() {
    const w = window as Window & { webkitSpeechRecognition?: new () => any; SpeechRecognition?: new () => any };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      setError("Voice input is not supported by this browser. You can still type your request.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      setPrompt(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => { setListening(false); setError("Voice input could not start."); };
    setListening(true);
    recognition.start();
  }

  const activeRun = runs.find(run => run.id === selected);

  return (
    <main className="chat-shell">
      <header className="chat-topbar">
        <button className="round-icon back-button" aria-label="Toggle conversation history" onClick={() => setSidebarOpen(v => !v)}>‹</button>
        <button className="identity-pill" onClick={() => { setMessages([]); setSelected(""); }}>
          <span className="brand-avatar"><span className="cat-face">●</span></span>
          <span>MUSKY AI <b>✦</b></span>
          <span className="identity-chevron">›</span>
        </button>
        <button className="round-icon more-button" aria-label="Show task information" onClick={() => setSidebarOpen(v => !v)}>•••</button>
      </header>

      {sidebarOpen && <aside className="history-drawer">
        <div className="drawer-head"><strong>Recent conversations</strong><button onClick={() => setSidebarOpen(false)}>×</button></div>
        <button className="new-chat" onClick={() => { setMessages([]); setSelected(""); setSidebarOpen(false); }}>＋ New chat</button>
        {runs.length === 0 ? <p className="drawer-empty">Your conversations will appear here.</p> : runs.map(run =>
          <button className={`history-item ${selected === run.id ? "current" : ""}`} key={run.id} onClick={() => void openRun(run)}>
            <span>{run.title}</span><small>{statusText(run.status)}</small>
          </button>
        )}
        <div className="drawer-status"><i className={online ? "connected" : ""}/>{online ? "Runtime connected" : "Runtime offline"}</div>
      </aside>}

      <section className={`chat-content ${messages.length ? "has-messages" : ""}`}>
        {messages.length === 0 ? <div className="welcome">
          <div className="welcome-avatar"><span className="cat-face large">●</span></div>
          <h1>MUSKY AI <b>✦</b></h1>
          <p>Your ideas. Your intelligence. Your creative workspace.</p>
          <div className="suggestions">
            <button onClick={() => void sendMessage(undefined, "Help me research and plan a new project.")}>⌕ <span>Research a project</span></button>
            <button onClick={() => void sendMessage(undefined, "Help me build a web application.")}>⌘ <span>Build an application</span></button>
            <button onClick={() => void sendMessage(undefined, "Help me plan a creative image and video workflow.")}>✧ <span>Create something</span></button>
          </div>
        </div> : <div className="conversation">
          {messages.map(message => <div className={`message ${message.role}`} key={message.id}>
            {message.role === "system" && <div className="message-avatar"><span className="cat-face">●</span></div>}
            <div className="message-body">
              <div className="message-label">{message.role === "user" ? "You" : "MUSKY AI"}</div>
              <p>{message.text}</p>
              {message.runId && <div className="task-reference">◈ Task created <code>{message.runId.slice(0, 8)}</code></div>}
            </div>
          </div>)}
          {busy && <div className="typing"><span/><span/><span/> MUSKY AI is preparing your task</div>}
        </div>}
      </section>

      <footer className="composer-area">
        {error && <div className="chat-error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
        {activeRun && <div className="active-task"><span>◈</span> {activeRun.title} <small>{statusText(activeRun.status)}</small></div>}
        {attachment && <div className="attachment-chip">▧ {attachment.name} <button onClick={() => setAttachment(null)}>×</button><small>Selected locally · not uploaded</small></div>}
        <form className="composer" onSubmit={sendMessage}>
          <label className="attach-button" aria-label="Attach a file">＋<input type="file" accept="image/*,video/*,.pdf,.txt,.doc,.docx" onChange={e => setAttachment(e.target.files?.[0] || null)}/></label>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} placeholder="Ask Anything" rows={1} aria-label="Message MUSKY AI"/>
          <button type="button" className={`mic-button ${listening ? "listening" : ""}`} aria-label="Use voice input" onClick={startVoice}>♩</button>
          <button type="submit" className="send-button" disabled={!prompt.trim() || busy} aria-label="Send message">{busy ? <span className="send-spinner"/> : <span className="send-bars">▮▮▮</span>}</button>
        </form>
        <p className="composer-note">MUSKY AI can make mistakes. Review important actions before approving them.</p>
      </footer>
    </main>
  );
}
