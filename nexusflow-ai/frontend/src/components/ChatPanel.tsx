import React, { useEffect, useState } from "react";
import { Send, BookOpen } from "lucide-react";
import { API_BASE, apiFetch } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import { ChatMessage } from "../types";

export const ChatPanel: React.FC = () => {
  const { token, activeWorkspaceId } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMessages([]);
    if (!activeWorkspaceId || !token) return;
    let cancelled = false;
    apiFetch<ChatMessage[]>(`/workspaces/${activeWorkspaceId}/chat/history`, {}, token)
      .then((history) => { if (!cancelled) setMessages(history); })
      .catch((err: Error) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [activeWorkspaceId, token]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !activeWorkspaceId || !token || streaming) return;

    const q = question.trim();
    setQuestion("");
    setStreaming(true);
    setError("");

    const localId = `pending-${Date.now()}-${Math.random()}`;
    const pending: ChatMessage = { local_id: localId, question: q, answer: "", citations: [] };
    setMessages((prev) => [...prev, pending]);

    try {
      const resp = await fetch(`${API_BASE}/workspaces/${activeWorkspaceId}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: q, top_k: 4 }),
      });
      if (!resp.ok) {
        const body = await resp.json().catch(() => null);
        throw new Error(body?.detail || resp.statusText || "Chat request failed");
      }

      const reader = resp.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("Streaming is not supported by this response");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let payload: { type: string; citations?: ChatMessage["citations"]; token?: string; latency_ms?: number };
          try { payload = JSON.parse(line.slice(6)); } catch { continue; }
          if (payload.type === "citations") {
            setMessages((prev) => {
              return prev.map((message) => message.local_id === localId
                ? { ...message, citations: payload.citations ?? [] }
                : message);
            });
          } else if (payload.type === "token") {
            setMessages((prev) => {
              return prev.map((message) => message.local_id === localId
                ? { ...message, answer: message.answer + (payload.token ?? "") }
                : message);
            });
          } else if (payload.type === "done") {
            setMessages((prev) => {
              return prev.map((message) => message.local_id === localId
                ? { ...message, latency_ms: payload.latency_ms }
                : message);
            });
          }
        }
        if (done) break;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed");
      setMessages((prev) => prev.filter((message) => message.local_id !== localId));
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex-1 overflow-y-auto space-y-6 pr-2">
        {messages.length === 0 && (
          <div className="h-full flex items-center justify-center text-slate-500 text-sm">
            Ask anything about your uploaded workspace documents.
          </div>
        )}
        {messages.map((m, idx) => (
          <div key={m.local_id ?? m.id ?? idx} className="space-y-3">
            <div className="bg-indigo-600/20 border border-indigo-500/30 rounded-xl p-3.5 text-sm">
              <span className="text-xs uppercase tracking-wider text-indigo-300 block mb-1">You</span>
              {m.question}
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-emerald-400">NexusFlow AI</span>
                {m.latency_ms !== undefined && <span>{m.latency_ms} ms</span>}
              </div>
              <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">{m.answer || "..."}</div>
              {m.citations.length > 0 && (
                <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                  {m.citations.map((c, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300"
                    >
                      <BookOpen className="w-3 h-3 text-indigo-400" />
                      {c.filename} #{c.chunk_index} ({c.score.toFixed(2)})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="mt-4 flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question grounded in your workspace docs..."
          className="flex-1 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-sm focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={streaming}
          className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          Ask
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-xs text-rose-400">{error}</p>}
    </div>
  );
};
