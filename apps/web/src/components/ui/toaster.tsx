import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import type { ToastType } from "../../store/toast-store";
import { useToastStore } from "../../store/toast-store";

const toastStyles: Record<ToastType, string> = {
  error: "border-red-200 bg-red-50 text-red-800",
  info: "border-slate-200 bg-white text-slate-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

const toastIcons: Record<ToastType, typeof Info> = {
  error: XCircle,
  info: Info,
  success: CheckCircle2,
};

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = toastIcons[toast.type];
        return (
          <output
            className={`pointer-events-auto flex items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-md ${toastStyles[toast.type]}`}
            key={toast.id}
          >
            <Icon className="mt-0.5 shrink-0" size={18} />
            <span className="flex-1">{toast.message}</span>
            <button
              aria-label="Dismiss notification"
              className="shrink-0 opacity-60 transition hover:opacity-100"
              onClick={() => dismiss(toast.id)}
              type="button"
            >
              <X size={16} />
            </button>
          </output>
        );
      })}
    </div>
  );
}
