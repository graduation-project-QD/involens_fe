import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Filter } from 'lucide-react'
import { getVendors } from '../../api/vendors'

/** Lets users search suppliers and apply a staged selection to the server list. */
export default function VendorFilter({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState([])
  const [search, setSearch] = useState('')
  const [options, setOptions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [position, setPosition] = useState({})
  const trigger = useRef(null)
  const menu = useRef(null)

  /** Opens a fresh draft or discards unapplied changes when closing the menu. */
  function toggleMenu() {
    console.debug('[Vendors] Toggling supplier filter', { open: !open })
    if (!open) {
      setDraft(selected)
      setSearch('')
    }
    setOpen(!open)
  }

  /** Keeps supplier options synchronized with the search, ignoring obsolete responses. */
  useEffect(() => {
    if (!open) return
    console.debug('[Vendors] Searching supplier options')
    const controller = new AbortController()
    setLoading(true)
    setOptions([])
    setError('')
    getVendors(search, controller.signal)
      .then((vendors) => {
        if (controller.signal.aborted) return
        console.debug('[Vendors] Supplier options loaded', {
          count: vendors.length,
        })
        setOptions(vendors)
      })
      .catch((failure) => {
        if (controller.signal.aborted) return
        console.warn('[Vendors] Supplier search failed')
        setError(failure.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [open, search])

  /** Positions the dropdown outside table overflow and dismisses drafts on Escape or outside clicks. */
  useEffect(() => {
    if (!open) return
    console.debug('[Vendors] Observing supplier menu')
    /** Aligns the supplier menu with its column while keeping it within the viewport. */
    function reposition() {
      console.debug('[Vendors] Positioning supplier menu')
      const bounds = trigger.current.getBoundingClientRect()
      const width = Math.min(300, window.innerWidth - 24)
      setPosition({
        width,
        left: Math.max(
          12,
          Math.min(bounds.left, window.innerWidth - width - 12),
        ),
        top: Math.max(
          12,
          Math.min(bounds.bottom + 6, window.innerHeight - 440),
        ),
      })
    }
    /** Discards the draft when the user leaves the supplier menu. */
    function dismiss(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return
      if (
        event.type !== 'keydown' &&
        (menu.current?.contains(event.target) ||
          trigger.current?.contains(event.target))
      )
        return
      console.debug('[Vendors] Discarding supplier draft')
      setOpen(false)
      if (event.type === 'keydown') trigger.current?.focus()
    }
    reposition()
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open])

  /** Updates the supplier search sent to the dedicated API. */
  function searchVendors(event) {
    console.debug('[Vendors] Supplier search changed')
    setSearch(event.target.value)
  }

  /** Adds or removes a supplier in the unapplied selection. */
  function toggleVendor(event) {
    const vendor = options.find(
      (item) => String(item.id) === event.target.value,
    )
    console.debug('[Vendors] Updating supplier draft', { id: vendor.id })
    setDraft((current) =>
      current.some((item) => item.id === vendor.id)
        ? current.filter((item) => item.id !== vendor.id)
        : [...current, vendor],
    )
  }

  /** Selects all currently displayed search results while retaining other draft selections. */
  function selectAll() {
    console.debug('[Vendors] Selecting visible suppliers', {
      count: options.length,
    })
    setDraft((current) => [
      ...current,
      ...options.filter(
        (option) => !current.some((item) => item.id === option.id),
      ),
    ])
  }

  /** Clears only the supplier draft until the user applies it. */
  function clearDraft() {
    console.debug('[Vendors] Clearing supplier draft')
    setDraft([])
  }

  /** Commits selected supplier IDs and closes the menu. */
  function applyDraft() {
    console.info('[Vendors] Applying suppliers', { count: draft.length })
    onChange(draft)
    setOpen(false)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={toggleMenu}
        aria-expanded={open}
        className={
          'inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold ' +
          (selected.length || open
            ? 'border-brand bg-emerald-50 text-brand'
            : 'border-slate-200 bg-white text-slate-600')
        }
      >
        <Filter size={13} className="shrink-0" />
        <span className="truncate">
          {selected.length
            ? selected.length + ' nhà cung cấp'
            : 'Tất cả nhà cung cấp'}
        </span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            style={position}
            role="group"
            aria-label="Lọc nhà cung cấp"
            className="fixed z-50 flex max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-xs text-slate-700 shadow-xl"
          >
            <div className="border-b border-slate-200 p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-semibold">Nhà cung cấp</span>
                <button
                  type="button"
                  onClick={selectAll}
                  disabled={loading || !!error || !options.length}
                  className="font-semibold text-brand disabled:opacity-40"
                >
                  Chọn tất cả
                </button>
              </div>
              <input
                autoFocus
                type="search"
                value={search}
                onChange={searchVendors}
                aria-label="Tìm nhà cung cấp"
                placeholder="Tìm nhà cung cấp..."
                className="h-10 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-brand focus:ring-1 focus:ring-brand"
              />
            </div>
            <div className="max-h-64 min-h-16 overflow-y-auto p-2">
              {loading ? (
                <p role="status" className="p-3">
                  Đang tải nhà cung cấp...
                </p>
              ) : error ? (
                <p role="alert" className="p-3 text-red-600">
                  {error}
                </p>
              ) : !options.length ? (
                <p className="p-3 text-slate-500">
                  Không tìm thấy nhà cung cấp.
                </p>
              ) : (
                options.map((vendor) => (
                  <label
                    key={vendor.id}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 hover:bg-emerald-50"
                  >
                    <input
                      type="checkbox"
                      value={vendor.id}
                      checked={draft.some((item) => item.id === vendor.id)}
                      onChange={toggleVendor}
                      className="size-4 shrink-0 accent-brand"
                    />
                    <span className="break-words">{vendor.name}</span>
                  </label>
                ))
              )}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 p-3">
              <button
                type="button"
                onClick={clearDraft}
                className="font-semibold text-brand"
              >
                Bỏ chọn
              </button>
              <button
                type="button"
                onClick={applyDraft}
                className="rounded-full bg-brand px-5 py-2 font-semibold text-white hover:opacity-90"
              >
                Áp dụng
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
