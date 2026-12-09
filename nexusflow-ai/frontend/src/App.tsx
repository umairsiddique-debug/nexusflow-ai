import React, { useEffect, useState } from "react";
import { BarChart3, FileText, LogOut, MessageSquare, Sparkles } from "lucide-react";
import { AnalyticsDashboard } from "./components/AnalyticsDashboard";
import { AuthModal } from "./components/AuthModal";
import { ChatPanel } from "./components/ChatPanel";
import { DocumentManager } from "./components/DocumentManager";
import { apiFetch } from "./lib/api";
import { useAuthStore } from "./store/authStore";
import { User, Workspace } from "./types";

type Tab = "chat" | "documents" | "analytics";

export default function App() {
  const { token, user, workspaces, activeWorkspaceId, setUser, setWorkspaces, setActiveWorkspaceId, logout } =
    useAuthStore();
  const [tab, setTab] = useState<Tab>("chat");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      apiFetch<User>("/auth/me", {}, token),
      apiFetch<Workspace[]>("/workspaces", {}, token),
    ])
      .then(([u, ws]) => {
        if (cancelled) return;
        setUser(u);
        setWorkspaces(ws);
      })
      .catch(() => {
        if (!cancelled) logout();
      });
    return () => { cancelled = true; };
  }, [token]);

  if (!token) return <AuthModal />;

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "chat", label: "AI RAG Chat", icon: <MessageSquare className="w-4 h-4" /> },
    { id: "documents", label: "Documents", icon: <FileText className="w-4 h-4" /> },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <aside className="w-64 bg-slate-900 border-r border-slate-800 p-4 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2 px-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <span className="font-bold tracking-tight">NexusFlow AI</span>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-500 px-2">Workspace</label>
            <select
              value={activeWorkspaceId ?? ""}
              onChange={(e) => setActiveWorkspaceId(e.target.value ? Number(e.target.value) : null)}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition ${
                  tab === item.id ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-800"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between px-2">
          <div className="truncate">
            <p className="text-xs font-medium truncate">{user?.full_name}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
          </div>
          <button onClick={logout} className="p-2 text-slate-400 hover:text-rose-400" title="Sign out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 max-w-5xl mx-auto w-full">
        {tab === "chat" && <ChatPanel />}
        {tab === "documents" && <DocumentManager />}
        {tab === "analytics" && <AnalyticsDashboard />}
      </main>
    </div>
  );
}
