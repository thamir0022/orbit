"use client";

import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { User } from "./user.types";

interface UserStore {
  user: User | null;
  actions: {
    setUser: (user: User | null) => void;
    clearUser: () => void;
  };
}

/** Holds the signed-in admin user and the actions that update or clear it. */
export const useUserStore = create<UserStore>()(
  devtools(
    (set) => ({
      user: null,
      actions: {
        setUser: (user) => set({ user }, false, "user/setUser"),
        clearUser: () => set({ user: null }, false, "user/clearUser"),
      },
    }),
    { name: "UserStore" },
  ),
);

export const useUser = () => useUserStore((state) => state.user);
export const useUserActions = () => useUserStore((state) => state.actions);
