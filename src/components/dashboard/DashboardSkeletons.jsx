const surface =
  'min-w-0 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.12)] sm:p-6'
const pulse = 'rounded bg-slate-200/70 motion-safe:animate-pulse'

/** Reserves the six overview cards while their initial request is pending. */
export function StatsSkeleton() {
  console.debug('[DashboardSkeletons] Rendering overview placeholders')
  return (
    <div
      role="status"
      aria-label="Đang tải thống kê tài liệu"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
    >
      <span className="sr-only">Đang tải thống kê tài liệu...</span>
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5"
        >
          <div className={`${pulse} mb-3 size-10 rounded-xl`} />
          <div className={`${pulse} h-5 w-3/4`} />
          <div className={`${pulse} mt-1 h-8 w-16`} />
        </div>
      ))}
    </div>
  )
}

/** Preserves the spending cards and chart layout during initial and period loads. */
export function SpendingSkeleton() {
  console.debug('[DashboardSkeletons] Rendering spending placeholders')
  return (
    <div role="status" aria-label="Đang tải thống kê chi tiêu">
      <span className="sr-only">Đang tải thống kê chi tiêu...</span>
      <div
        aria-hidden="true"
        className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="min-h-28 rounded-2xl border border-slate-200/70 p-4 sm:min-h-29"
          >
            <div className={`${pulse} h-4 w-1/2`} />
            <div className={`${pulse} mt-2 h-7 w-3/4 sm:h-8`} />
            <div className={`${pulse} mt-1 h-4 w-1/3`} />
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="mt-6 grid min-w-0 gap-7 xl:grid-cols-[1.7fr_1fr]"
      >
        <div className="min-h-[352px] min-w-0">
          <div className={`${pulse} h-5 w-56 max-w-full`} />
          <div className={`${pulse} mt-5 h-64 w-full`} />
          <div className={`${pulse} mt-3 h-4 w-full`} />
        </div>
        <div className="min-h-[352px] min-w-0">
          <div className={`${pulse} h-5 w-48 max-w-full`} />
          <div className="mt-5 space-y-4">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index}>
                <div className={`${pulse} mb-1.5 h-4 w-3/4`} />
                <div className={`${pulse} h-1.5 w-full`} />
              </div>
            ))}
          </div>
          <div className={`${pulse} mt-5 h-11 w-full rounded-xl`} />
        </div>
      </div>
    </div>
  )
}

/** Reserves the daily uploads chart while its summary request is pending. */
export function ActivitySkeleton() {
  console.debug('[DashboardSkeletons] Rendering daily chart placeholder')
  return (
    <section
      role="status"
      aria-label="Đang tải biểu đồ tài liệu"
      className={surface}
    >
      <span className="sr-only">Đang tải biểu đồ tài liệu...</span>
      <div aria-hidden="true">
        <div className={`${pulse} h-5 w-72 max-w-full`} />
        <div className={`${pulse} mt-1 h-4 w-24`} />
        <div className={`${pulse} mt-5 h-40 w-full`} />
        <div className={`${pulse} mb-1 mt-3 h-4 w-full`} />
      </div>
    </section>
  )
}

/** Reserves five recent document rows without rendering fake actionable documents. */
export function DocumentsSkeleton() {
  console.debug('[DashboardSkeletons] Rendering recent document placeholders')
  return (
    <section
      role="status"
      aria-label="Đang tải tài liệu gần đây"
      className={surface}
    >
      <span className="sr-only">Đang tải tài liệu gần đây...</span>
      <div aria-hidden="true">
        <div className={`${pulse} mb-4 h-5 w-48`} />
        <div className="overflow-x-auto">
          <div className="min-w-[850px]">
            <div className={`${pulse} h-10 w-full`} />
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-8 border-b border-slate-100 px-3 py-4"
              >
                <div className={`${pulse} h-8 w-4/5`} />
                <div className={`${pulse} h-8 w-3/4`} />
                <div className={`${pulse} h-8 w-3/4 rounded-full`} />
                <div className={`${pulse} h-8 w-16`} />
              </div>
            ))}
          </div>
        </div>
        <div className={`${pulse} ml-auto mt-4 h-4 w-32`} />
      </div>
    </section>
  )
}
