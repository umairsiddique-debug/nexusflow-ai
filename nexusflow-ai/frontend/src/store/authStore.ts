import { create } from "zustand";
import { User, Workspace } from "../types";

interface AuthState {
  token: string | null;
  user: User | null;
  workspaces: Workspace[];
  activeWorkspaceId: number | null;
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;
  setActiveWorkspaceId: (id: number | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem("nexus_token"),
  user: null,
  workspaces: [],
  activeWorkspaceId: null,
  setToken: (token) => {
    if (token) localStorage.setItem("nexus_token", token);
    else localStorage.removeItem("nexus_token");
    set({ token });
  },
  setUser: (user) => set({ user }),
  setWorkspaces: (workspaces) =>
    set((state) => ({
      workspaces,
      activeWorkspaceId: workspaces.some((workspace) => workspace.id === state.activeWorkspaceId)
        ? state.activeWorkspaceId
        : workspaces[0]?.id ?? null,
    })),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
  logout: () => {
    localStorage.removeItem("nexus_token");
    set({ token: null, user: null, workspaces: [], activeWorkspaceId: null });
  },
}));
