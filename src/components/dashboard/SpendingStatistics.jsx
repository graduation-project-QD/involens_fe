import { useEffect, useState } from 'react'
import { getSpending } from '../../api/dashboard'
import { SpendingSkeleton } from './DashboardSkeletons'

const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** Loads spending with a stable loading layout and cancels superseded period requests. */
export default function SpendingStatistics() {
  const now = new Date()
  const [year, setYear] = useState(2020)
  const [selectedMonth, setSelectedMonth] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  console.debug('[SpendingStatistics] Rendering statistics', {
    year,
    selectedMonth,
  })

  /** Fetches one period, keeping previous responses from overwriting newer selections. */
  useEffect(() => {
    console.info('[SpendingStatistics] Loading period', { year, selectedMonth })
    const controller = new AbortController()
    setResult(null)
    setError('')
    getSpending(year, selectedMonth, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setResult({ year, month: selectedMonth, data })
        console.info('[SpendingStatistics] Period loaded', {
          year,
          selectedMonth,
        })
      })
      .catch((failure) => {
        if (controller.signal.aborted) return
        console.error('[SpendingStatistics] Period load failed', {
          year,
          selectedMonth,
        })
        setError(failure.message)
      })
    return () => {
      console.debug('[SpendingStatistics] Cancelling period request')
      controller.abort()
    }
  }, [year, selectedMonth])

  /** Selects a year from the supported list and triggers a spending refresh. */
  function commitYear(event) {
    console.debug('[SpendingStatistics] Updating selected year')
    const value = Number(event.target.value)
    setYear(value)
    console.info('[SpendingStatistics] Year selected', { year: value })
  }

  const data =
    result?.year === year && result?.month === selectedMonth
      ? result.data
      : null
  const months = data?.monthly_spending || []
  const selected = selectedMonth !== 0
  const annualTotal = data?.annual.total_amount
  const annualCount = data?.annual.invoice_count
  const total = data?.selected_period.total_amount
  const count = data?.selected_period.invoice_count
  const change = data?.change_amount ?? 0
  const suppliers = data?.top_vendors || []
  const pendingCount = data?.pending_invoice_count
  const chartMaximum = Math.max(...months.map((item) => item.total_amount), 1)
  const vendorMaximum = Math.max(
    ...suppliers.map((item) => item.total_amount),
    1,
  )
  const period = selected ? `tháng ${selectedMonth}` : `năm ${year}`
  const metrics = [
    {
      label: `Tổng chi năm ${year}`,
      value: `${money.format(annualTotal)} ₫`,
      detail: `${annualCount} hóa đơn`,
      style: 'border-blue-100 bg-blue-50/70 text-blue-950',
    },
    {
      label: selected ? `Chi tháng ${selectedMonth}` : 'Chi cả năm',
      value: `${money.format(total)} ₫`,
      detail: `${count} hóa đơn`,
      style: 'border-emerald-700 bg-emerald-700 text-white',
    },
    {
      label: 'Thay đổi',
      value: (
        <span className={change < 0 ? 'text-red-600' : change > 0 ? 'text-emerald-600' : undefined}>
          {change < 0 ? '▼ ' : change > 0 ? '▲ ' : ''}
          {money.format(Math.abs(change))} ₫
        </span>
      ),
      detail: selected ? 'so với tháng trước' : 'so với kỳ trước',
      style: change < 0
        ? 'border-red-100 bg-red-50/70 text-slate-900'
        : 'border-emerald-100 bg-emerald-50/70 text-slate-900',
    },
    {
      label: 'Giá trị TB mỗi hóa đơn',
      style: 'border-slate-200 bg-slate-50 text-slate-800',
      value:
        data?.selected_period.average_invoice_amount == null
          ? '—'
          : `${money.format(data.selected_period.average_invoice_amount)} ₫`,
    },
  ]

  /** Updates the period; clicking the active bar returns to the annual view. */
  function selectMonth(month, toggle = false) {
    console.info('[SpendingStatistics] Updating period', { month, toggle })
    setSelectedMonth(toggle && month === selectedMonth ? 0 : month)
    console.debug('[SpendingStatistics] Period update queued')
  }

  return (
    <section
      aria-labelledby="spending-title"
      className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.12)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="spending-title" className="text-lg font-semibold">
              Thống kê chi tiêu
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tính theo ngày trên hóa đơn, chỉ gồm hóa đơn đã duyệt
          </p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Năm thống kê"
            value={year}
            onChange={commitYear}
            className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-sm font-medium text-slate-800"
          >
            {Array.from(
              { length: now.getFullYear() - 2018 + 1 },
              (_, index) => 2018 + index,
            ).map((optionYear) => (
              <option key={optionYear} value={optionYear}>
                Năm {optionYear}
              </option>
            ))}
          </select>
          <select
            aria-label="Tháng thống kê"
            value={selectedMonth}
            onChange={(event) => selectMonth(Number(event.target.value))}
            className="rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-sm font-medium text-slate-800"
          >
            <option value={0}>Cả năm</option>
            {Array.from({ length: 12 }, (_, index) => index + 1).map(
              (month) => (
                <option key={month} value={month}>
                  Tháng {month}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      ) : !data ? (
        <SpendingSkeleton />
      ) : (
        <>
          <div
            className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            aria-live="polite"
          >
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className={`min-h-28 min-w-0 rounded-2xl border p-4 sm:min-h-29 ${metric.style}`}
              >
                <p className="text-xs font-semibold uppercase">{metric.label}</p>
                <p
                  className="mt-2 text-xl font-bold tabular-nums sm:text-2xl"
                >
                  {metric.value}
                </p>
                {metric.detail && (
                  <p className="mt-1 text-xs opacity-80">{metric.detail}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 grid min-w-0 gap-7 xl:grid-cols-[1.7fr_1fr]">
            <div className="min-h-[352px] min-w-0">
              <h3 className="border-l-[3px] border-emerald-600 pl-2 text-sm font-semibold text-slate-900">
                Chi tiêu theo tháng, năm {year}
              </h3>
              <div className="mt-5 overflow-x-auto pb-2">
                <div className="flex min-w-[480px] gap-3">
                  <div
                    aria-hidden="true"
                    className="flex h-64 w-24 shrink-0 flex-col justify-between text-right text-xs text-slate-500"
                  >
                    {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
                      <span key={ratio}>
                        {money.format(chartMaximum * ratio)} ₫
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex h-64 items-end gap-2 border-b border-slate-200 bg-[linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[length:100%_25%] sm:gap-3">
                      {months.map((item) => (
                        <button
                          key={item.month}
                          type="button"
                          aria-label={`Tháng ${item.month}: ${money.format(item.total_amount)} đồng`}
                          aria-pressed={selectedMonth === item.month}
                          title={`Tháng ${item.month}: ${money.format(item.total_amount)} ₫`}
                          onClick={() => selectMonth(item.month, true)}
                          className={`min-w-0 flex-1 rounded-t-md transition-colors ${selectedMonth === item.month ? 'bg-brand hover:bg-brand/90' : 'bg-brand/25 hover:bg-brand/50'}`}
                          style={{
                            height:
                              item.total_amount === 0
                                ? '4px'
                                : `${(item.total_amount / chartMaximum) * 100}%`,
                          }}
                        />
                      ))}
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-3 flex gap-2 sm:gap-3"
                    >
                      {months.map((item) => (
                        <span
                          key={item.month}
                          className={`flex-1 text-center text-xs ${selectedMonth === item.month ? 'font-bold text-brand' : 'text-slate-500'}`}
                        >
                          T{item.month}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="min-h-[352px] min-w-0">
              <h3 className="border-l-[3px] border-emerald-600 pl-2 text-sm font-semibold text-slate-900">
                Top nhà cung cấp – {period}
              </h3>
              <div className="mt-5 space-y-4">
                {suppliers.length ? (
                  suppliers.map((supplier) => (
                    <div key={supplier.vendor_name}>
                      <div className="mb-1.5 flex justify-between gap-3 text-xs">
                        <span>{supplier.vendor_name}</span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {decimal.format(supplier.total_amount / 1000000)} tr
                        </span>
                      </div>
                      <div
                        className="h-1.5 overflow-hidden rounded-full bg-slate-100"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{
                            width: `${(supplier.total_amount / vendorMaximum) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p
                    role="status"
                    className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center text-sm text-slate-600"
                  >
                    Chưa có dữ liệu nhà cung cấp cho kỳ này.
                  </p>
                )}
              </div>
              <p className="mt-5 rounded-xl bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-700">
                {pendingCount} hóa đơn đang chờ duyệt chưa được tính vào thống
                kê.
              </p>
            </div>
          </div>
        </>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
        <p className="text-slate-500">
          Bấm vào cột để xem một tháng. Bấm lại để về cả năm.
        </p>
      </div>
    </section>
  )
}
