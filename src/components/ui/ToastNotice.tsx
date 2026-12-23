import { useBookStore } from '../../store/useBookStore';

export function ToastNotice() {
  const toasts = useBookStore((s) => s.toasts);
  const dismissToast = useBookStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed top-20 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition ${
            toast.tone === 'error'
              ? 'bg-red-900/90 text-white'
              : toast.tone === 'success'
                ? 'bg-neutral-900/88 text-white'
                : 'border border-neutral-200 bg-white/92 text-neutral-800'
          }`}
        >
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="cursor-pointer text-left"
          >
            {toast.text}
          </button>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismissToast(toast.id);
              }}
              className="cursor-pointer rounded-full bg-amber-500/25 px-2.5 py-0.5 text-[11px] font-semibold underline-offset-2 hover:underline"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
