"use client";

import { create } from "zustand";

interface ErrorDialogStore {
  dialog: { title: string; message: string } | null;
  actions: {
    showErrorDialog: (title: string, message: string) => void;
    closeErrorDialog: () => void;
  };
}

/** Holds the error shown in the admin dialog. A null dialog means it is closed. */
export const useErrorDialogStore = create<ErrorDialogStore>()((set) => ({
  dialog: null,
  actions: {
    showErrorDialog: (
      title = "Something went wrong",
      message = "Please try again",
    ) => set({ dialog: { title, message } }),
    closeErrorDialog: () => set({ dialog: null }),
  },
}));

export const useErrorDialog = () =>
  useErrorDialogStore((state) => state.dialog);
export const useErrorDialogActions = () =>
  useErrorDialogStore((state) => state.actions);
