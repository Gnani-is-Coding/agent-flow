import { create } from "zustand";
import type { User } from "@agentflow/shared";
import { persist } from "zustand/middleware";

interface AuthState {
  user: User | null;
  hydrated: boolean;
  setUser: (user: User) => void;
  clear: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      hydrated: false,
      setUser: (user) => set({ user }),
      clear: () => set({ user: null }),
    }),
    {
      name: "auth",
      partialize: ({ user }) => ({ user }),
      // rehydrated in _app after mount, so server and first client render match
      skipHydration: true, // persist doesnt load until we call rehydrate().
      onRehydrateStorage: () => () => useAuth.setState({ hydrated: true }),
    },
  ),
);
