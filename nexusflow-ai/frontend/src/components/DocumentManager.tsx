import React, { useEffect, useState } from "react";
import { FileText, Trash2, UploadCloud } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuthStore } from "../store/authStore";
import { DocumentItem } from "../types";

export const DocumentManager: React.FC = () => {
  const { token, activeWorkspaceId } = useAuthStore();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadDocs = async () => {
    if (!activeWorkspaceId || !token) return;
    setLoading(true);
    try {
      const data = await apiFetch<DocumentItem[]>(`/workspaces/${activeWorkspaceId}/documents`, {}, token);
      setDocs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load documents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, [activeWorkspaceId, token]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeWorkspaceId || !token) return;
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      await apiFetch(`/workspaces/${activeWorkspaceId}/documents/upload`, { method: "POST", body: form }, token);
      await loadDocs();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDelete = async (id: number) => {
    if (!activeWorkspaceId || !token) return;
    setError("");
    try {
      await apiFetch(`/workspaces/${activeWorkspaceId}/documents/${id}`, { method: "DELETE" }, token);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete document");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Knowledge Base Documents</h2>
          <p className="text-xs text-slate-400">Upload PDF, Markdown, TXT, or CSV files for hybrid RAG indexing.</p>
        </div>
        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium">
          <UploadCloud className="w-4 h-4" />
          {uploading ? "Indexing..." : "Upload File"}
          <input type="file" accept=".pdf,.txt,.md,.csv" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      <div className="grid gap-3">
        {loading && <p className="text-sm text-slate-400">Loading documents...</p>}
        {!loading && docs.length === 0 && (
          <div className="p-10 text-center border border-dashed border-slate-800 rounded-xl text-slate-500 text-sm">
            No documents indexed yet. Upload your first file to start chatting with citations.
          </div>
        )}
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="flex items-center justify-between p-4 rounded-xl bg-slate-900 border border-slate-800"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-indigo-400" />
              <div>
                <p className="text-sm font-medium">{doc.filename}</p>
                <p className="text-xs text-slate-400">
                  {doc.chunk_count} chunks · {doc.char_count.toLocaleString()} chars ·{" "}
                  <span className="text-emerald-400">{doc.status}</span>
                </p>
              </div>
            </div>
            <button
              onClick={() => handleDelete(doc.id)}
              className="p-2 text-slate-400 hover:text-rose-400 transition"
              title="Delete document"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
