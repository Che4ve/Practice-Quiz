import { create } from "zustand";

export type ToastType = "success" | "error" | "info";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastStoreState {
  toasts: Toast[];
  notify: (type: ToastType, message: string) => void;
  dismiss: (id: string) => void;
}

const TOAST_TTL_MS = 4000;
let counter = 0;

export const useToastStore = create<ToastStoreState>((set, get) => ({
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  notify: (type, message) => {
    counter += 1;
    const id = `toast-${Date.now()}-${counter}`;
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    setTimeout(() => get().dismiss(id), TOAST_TTL_MS);
  },
  toasts: [],
}));

export function notifyToast(type: ToastType, message: string): void {
  useToastStore.getState().notify(type, message);
}
