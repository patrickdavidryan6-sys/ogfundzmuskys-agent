"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Run = { id: string; title: string; status: string; created_at: number };
type Message = { id: string; role: "user" | "assistant"; text: string; runId?: string };
type VideoJob = { id: string; status: string; url?: string | null; error?: string | null };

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
  const [mode, setMode] = useState<"chat" | "video">("chat");
  const [videoJob, setVideoJob] = useState<VideoJob | null>(null);
  const [duration, setDuration] = useState("10");
  const [ratio, setRatio] = useState("16:9");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/runs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Runtime unavailable");
      setRuns(data.runs || []);
      setOnline(true);
    } catch { setOnline(false); }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!videoJob?.id || ["completed", "failed"].includes(videoJob.status)) return;
    let active = true;
    const check = async () => {
      try {
        const response = await fetch(`/api/heygen/videos/${encodeURIComponent(videoJob.id)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check HeyGen job");
        if (active) setVideoJob(current => current ? {
          ...current, status: data.status || "processing", url: data.video_url || null,
          error: data.failure_message || null
        } : current);
      } catch (err) {
        if (active) setVideoJob(current => current ? { ...current, error: err instanceof Error ? err.message : "Status check failed" } : current);
      }
    };
    const timer = window.setInterval(() => void check(), 12000);
    void check();
    return () => { active = false; window.clearInterval(timer); };
  }, [videoJob?.id, videoJob?.status]);

  async function sendMessage(event?: FormEvent, suggested?: string) {
    event?.preventDefault();
    const text = (suggested ?? prompt).trim();
    if (!text || busy) return;
    if (mode === "video") { await generateVideo(text); return; }
    setBusy(true); setError(""); setPrompt("");
    const nextMessages: Message[] = [...messages, { id: crypto.randomUUID(), role: "user", text }];
    setMessages(nextMessages);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.map(({ role, text: content }) => ({ role, content })) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "OpenAI request failed");
      setMessages(current => [...current, { id: crypto.randomUUID(), role: "assistant", text: data.text || "I couldn't produce a response." }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach OpenAI");
      setMessages(current => current.filter(message => message.id !== nextMessages[nextMessages.length - 1].id));
      setPrompt(text);
    } finally { setBusy(false); }
  }

  async function generateVideo(text: string) {
    setBusy(true); setError(""); setPrompt("");
    setMessages(current => [...current, { id: crypto.randomUUID(), role: "user", text: `Create a HeyGen video: ${text}` }]);
    try {
      const response = await fetch("/api/heygen/videos", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: text, duration: Number(duration), aspect_ratio: ratio, resolution: "768p" })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "HeyGen video request failed");
      setVideoJob({ id: data.video_id, status: data.status || "pending" });
      setMessages(current => [...current, {
        id: crypto.randomUUID(), role: "assistant",
        text: `HeyGen accepted your video request. Job ID: ${data.video_id}. I’ll check its render status and show the video here when it is ready.`
      }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit video");
    } finally { setBusy(false); }
  }

  async function openRun(run: Run) {
    setSelected(run.id); setSidebarOpen(false);
    try {
      const response = await fetch(`/api/runs/${run.id}`, { cache: "no-store" });
      const data = await response.json();
      setMessages([
        { id: crypto.randomUUID(), role: "user", text: data.run.title },
        { id: crypto.randomUUID(), role: "assistant", text: `Task status: ${statusText(data.run.status)}. This workflow is stored in your local runtime. Start a new chat to continue with the live AI conversation.`, runId: run.id }
      ]);
    } catch { setError("Could not load this task."); }
  }

  function startVoice() {
    const w = window as Window & { webkitSpeechRecognition?: new () => any; SpeechRecognition?: new () => any };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) { setError("Voice input is not supported by this browser."); return; }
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
    setListening(true); recognition.start();
  }

  const activeRun = runs.find(run => run.id === selected);

  return (
    <main className="chat-shell">
      <header className="chat-topbar">
        <button className="round-icon back-button" aria-label="Toggle conversation history" onClick={() => setSidebarOpen(v => !v)}>‹</button>
        <button className="identity-pill" onClick={() => { setMessages([]); setSelected(""); setVideoJob(null); }}>
          <span className="brand-avatar"><span className="cat-face">●</span></span>
          <span>MUSKY AI <b>✦</b></span><span className="identity-chevron">›</span>
        </button>
        <button className="round-icon more-button" aria-label="Show conversation history" onClick={() => setSidebarOpen(v => !v)}>•••</button>
      </header>

      {sidebarOpen && <aside className="history-drawer">
        <div className="drawer-head"><strong>Recent tasks</strong><button onClick={() => setSidebarOpen(false)}>×</button></div>
        <button className="new-chat" onClick={() => { setMessages([]); setSelected(""); setVideoJob(null); setSidebarOpen(false); }}>＋ New chat</button>
        {runs.length === 0 ? <p className="drawer-empty">Your saved workflows appear here.</p> : runs.map(run =>
          <button className={`history-item ${selected === run.id ? "current" : ""}`} key={run.id} onClick={() => void openRun(run)}>
            <span>{run.title}</span><small>{statusText(run.status)}</small>
          </button>
        )}
        <div className="drawer-status"><i className={online ? "connected" : ""}/>{online ? "Task runtime connected" : "Task runtime offline"}</div>
      </aside>}

      <section className={`chat-content ${messages.length ? "has-messages" : ""}`}>
        {messages.length === 0 ? <div className="welcome">
          <div className="welcome-avatar"><span className="cat-face large">●</span></div>
          <h1>MUSKY AI <b>✦</b></h1>
          <p>Your ideas. Your intelligence. Your creative workspace.</p>
          <div className="suggestions">
            <button onClick={() => { setMode("chat"); setPrompt("Help me research and plan a new project."); }}>⌕ <span>Research a project</span></button>
            <button onClick={() => { setMode("chat"); setPrompt("Help me build a web application."); }}>⌘ <span>Build an application</span></button>
            <button onClick={() => { setMode("video"); setPrompt("A cinematic product introduction with warm studio lighting, elegant camera movement and natural sound."); }}>▶ <span>Create a video</span></button>
          </div>
        </div> : <div className="conversation">
          {messages.map(message => <div className={`message ${message.role === "assistant" ? "system" : "user"}`} key={message.id}>
            {message.role === "assistant" && <div className="message-avatar"><span className="cat-face">●</span></div>}
            <div className="message-body">
              <div className="message-label">{message.role === "user" ? "You" : "MUSKY AI"}</div>
              <p>{message.text}</p>
              {message.runId && <div className="task-reference">◈ Task <code>{message.runId.slice(0, 8)}</code></div>}
            </div>
          </div>)}
          {videoJob && <div className="video-result">
            <div className="video-result-head">HEYGEN VIDEO <span>{statusText(videoJob.status)}</span></div>
            {videoJob.url ? <video controls playsInline src={videoJob.url}/> : <p>{videoJob.status === "failed" ? (videoJob.error || "Video generation failed.") : "Your video is rendering. MUSKY AI is checking the job status."}</p>}
            {videoJob.url && <a href={videoJob.url} target="_blank" rel="noreferrer">Open video file ↗</a>}
          </div>}
          {busy && <div className="typing"><span/><span/><span/> MUSKY AI is working</div>}
        </div>}
      </section>

      <footer className="composer-area">
        {error && <div className="chat-error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
        {activeRun && <div className="active-task">◈ {activeRun.title}<small>{statusText(activeRun.status)}</small></div>}
        {attachment && <div className="attachment-chip">▧ {attachment.name}<button onClick={() => setAttachment(null)}>×</button><small>Selected locally · upload is not yet enabled</small></div>}
        {mode === "video" && <div className="video-options">
          <label>Duration <select value={duration} onChange={e => setDuration(e.target.value)}><option value="5">5 sec</option><option value="10">10 sec</option><option value="15">15 sec</option></select></label>
          <label>Format <select value={ratio} onChange={e => setRatio(e.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>3:4</option><option>21:9</option></select></label>
          <span>HeyGen Video · 768p</span>
        </div>}
        <div className="mode-switch" role="group" aria-label="Choose AI mode">
          <button className={mode === "chat" ? "selected" : ""} onClick={() => setMode("chat")}>✦ Chat · OpenAI</button>
          <button className={mode === "video" ? "selected" : ""} onClick={() => setMode("video")}>▶ Video · HeyGen</button>
        </div>
        <form className="composer" onSubmit={sendMessage}>
          <label className="attach-button" aria-label="Select a file">＋<input type="file" accept="image/*,video/*,.pdf,.txt,.doc,.docx" onChange={e => setAttachment(e.target.files?.[0] || null)}/></label>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} placeholder={mode === "video" ? "Describe the video to create" : "Ask Anything"} rows={1} aria-label="Message MUSKY AI"/>
          {mode === "chat" && <button type="button" className={`mic-button ${listening ? "listening" : ""}`} aria-label="Use voice input" onClick={startVoice}>♩</button>}
          <button type="submit" className="send-button" disabled={!prompt.trim() || busy} aria-label={mode === "video" ? "Generate HeyGen video" : "Send message"}>{busy ? <span className="send-spinner"/> : <span className="send-bars">{mode === "video" ? "▶" : "▮▮▮"}</span>}</button>
        </form>
        <p className="composer-note">{mode === "video" ? "HeyGen video generation may consume paid credits. Submitting this request starts generation." : "OpenAI powers chat. MUSKY AI keeps external actions behind your approval."}</p>
      </footer>
    </main>
  );
}
