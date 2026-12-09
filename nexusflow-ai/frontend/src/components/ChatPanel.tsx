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

  useEffect(() => {
    if (!activeWorkspaceId || !token) return;
    apiFetch<ChatMessage[]>(`/workspaces/${activeWorkspaceId}/chat/history`, {}, token)
      .then(setMessages)
      .catch(() => {});
  }, [activeWorkspaceId, token]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !activeWorkspaceId || !token || streaming) return;

    const q = question.trim();
    setQuestion("");
    setStreaming(true);

    const pending: ChatMessage = { question: q, answer: "", citations: [] };
    setMessages((prev) => [...prev, pending]);

    try {
      const resp = await fetch(`${API_BASE}/workspaces/${activeWorkspaceId}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: q, top_k: 4 }),
      });

      const reader = resp.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) return;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value).split("\n");
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = JSON.parse(line.slice(6));
          if (payload.type === "citations") {
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = { ...copy[copy.length - 1], citations: payload.citations };
              return copy;
            });
          } else if (payload.type === "token") {
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = {
                ...copy[copy.length - 1],
                answer: copy[copy.length - 1].answer + payload.token,
              };
              return copy;
            });
          } else if (payload.type === "done") {
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = { ...copy[copy.length - 1], latency_ms: payload.latency_ms };
              return copy;
            });
          }
        }
      }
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
          <div key={idx} className="space-y-3">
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
    </div>
  );
};
