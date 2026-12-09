import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import { AnalyticsOverview } from "../types";

export const AnalyticsDashboard: React.FC = () => {
  const { token, activeWorkspaceId } = useAuthStore();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!activeWorkspaceId || !token) return;
    setData(null);
    setError("");
    let cancelled = false;
    apiFetch<AnalyticsOverview>(`/workspaces/${activeWorkspaceId}/analytics`, {}, token)
      .then((result) => { if (!cancelled) setData(result); })
      .catch((err: Error) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [activeWorkspaceId, token]);

  if (error) return <div role="alert" className="text-sm text-rose-400">{error}</div>;
  if (!data) return <div className="text-sm text-slate-400">Loading workspace metrics...</div>;

  const cards = [
    { label: "Documents Indexed", value: data.total_documents },
    { label: "Vector Chunks", value: data.total_chunks },
    { label: "Total RAG Queries", value: data.total_queries },
    { label: "Avg Latency (ms)", value: data.avg_latency_ms },
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Workspace Usage & Latency</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="p-5 rounded-xl bg-slate-900 border border-slate-800">
            <p className="text-xs text-slate-400">{c.label}</p>
            <p className="text-2xl font-bold mt-1 text-white">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 h-80">
        <p className="text-sm font-medium mb-4">Daily Query Volume</p>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart data={data.daily_series}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#1e293b" }} />
            <Bar dataKey="queries" fill="#6366f1" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
