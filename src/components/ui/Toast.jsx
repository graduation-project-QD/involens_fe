import { Check, CircleAlert, X } from 'lucide-react'

/** Displays a dismissible message while the caller controls its lifetime. */
export default function Toast({ title, children, error = false, onDismiss, dismissLabel = 'Đóng thông báo' }) {
  console.debug('[Toast] Rendering notification', { error })
  const Icon = error ? CircleAlert : Check
  const colors = error ? 'border-red-600 bg-red-50 text-red-900' : 'border-green-600 bg-emerald-50 text-green-950'

  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex w-fit max-w-[min(32rem,calc(100vw-2rem))] items-center gap-3 rounded-xl border-l-4 px-4 py-3 shadow-lg ${colors}`}
    >
      <span className={`shrink-0 rounded-full p-1.5 text-white ${error ? 'bg-red-600' : 'bg-green-600'}`}>
        <Icon size={18} strokeWidth={3} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="font-bold leading-5">{title}</p>
        <p className="mt-1 text-sm text-slate-600">{children}</p>
      </div>
      <button
        type="button"
        aria-label={dismissLabel}
        onClick={onDismiss}
        className="shrink-0 self-start rounded-md p-1 hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-current"
      >
        <X size={18} strokeWidth={3} aria-hidden="true" />
      </button>
    </div>
  )
}
