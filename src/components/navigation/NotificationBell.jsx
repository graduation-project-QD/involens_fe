import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Bell, CircleAlert, CircleCheck, Clock3, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  getNotifications,
  markNotificationsRead,
} from '../../api/notifications'
import { useNotifications } from '../../context/DocumentStatusContext'

const groupPresentation = {
  SUCCESS: {
    label: 'Trích xuất thành công',
    outcome: 'đã trích xuất thành công',
    icon: CircleCheck,
    color: 'bg-emerald-100 text-emerald-700',
    path: '/invoices',
  },
  REVIEW_REQUIRED: {
    label: 'Hóa đơn cần kiểm tra',
    outcome: 'cần duyệt',
    icon: Clock3,
    color: 'bg-amber-50 text-amber-700',
    path: '/approvals',
  },
  FAILURE: {
    label: 'Lỗi xử lý hoặc tải file',
    outcome: 'gặp lỗi khi tải lên hoặc xử lý',
    detailPath: '/documents',
    icon: CircleAlert,
    color: 'bg-red-50 text-red-700',
    path: '/errors',
  },
}

/** Describes the last group update relative to the current time for notification readers. */
function describeTime(value) {
  console.debug('[Notifications] Formatting update time')
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ''
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
  if (minutes === 0) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`
  return `${Math.floor(minutes / 1440)} ngày trước`
}

/** Shows file outcomes and legacy groups, marking the selected notification read before navigation. */
export default function NotificationBell({ mobile = false, onNavigate }) {
  console.debug('[Notifications] Rendering bell', { mobile })
  const { unreadCount, notificationRevision, refreshSummary } =
    useNotifications()
  const [open, setOpen] = useState(false)
  const [pages, setPages] = useState(1)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [panelPosition, setPanelPosition] = useState(null)
  const root = useRef(null)
  const trigger = useRef(null)
  const operation = useRef(false)
  const panelId = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const sections = [
    { label: 'Mới', items: [] },
    { label: 'Trước đó', items: [] },
  ]
  for (const item of items) sections[item.read ? 1 : 0].items.push(item)

  /** Keeps the notification panel beside its bell as the viewport or sidebar moves. */
  useLayoutEffect(() => {
    if (!open) return
    console.debug('[Notifications] Tracking popup position')
    /** Anchors the pointer to the bell and keeps the panel inside the viewport. */
    function positionPanel() {
      const bounds = trigger.current?.getBoundingClientRect()
      if (!bounds) return
      const width = Math.min(350, window.innerWidth - 16)
      const center = bounds.left + bounds.width / 2
      const left = Math.max(
        8,
        Math.min(center - 32, window.innerWidth - width - 8),
      )
      const top = bounds.bottom + 8
      console.debug('[Notifications] Aligning popup with bell')
      setPanelPosition({
        left,
        top,
        pointer: center - left,
        maxHeight: Math.max(0, window.innerHeight - top - 8),
      })
    }
    positionPanel()
    window.addEventListener('resize', positionPanel)
    window.addEventListener('scroll', positionPanel, true)
    /** Releases position tracking when notifications close. */
    return () => {
      console.debug('[Notifications] Stopping popup position tracking')
      window.removeEventListener('resize', positionPanel)
      window.removeEventListener('scroll', positionPanel, true)
    }
  }, [open, mobile])

  /** Loads visible pages only while open and cancels stale requests on close or newer events. */
  useEffect(() => {
    if (!open) return
    console.info('[Notifications] Loading open popup', { pages })
    const controller = new AbortController()
    /** Reloads the displayed range so websocket changes cannot leave older pages stale. */
    async function loadGroups() {
      setLoading(true)
      setError('')
      try {
        const groups = new Map()
        let latestTotal = 0
        for (let page = 1; page <= pages; page += 1) {
          const result = await getNotifications(page, controller.signal)
          if (
            !Array.isArray(result?.items) ||
            !Number.isSafeInteger(result.total) ||
            result.total < 0
          )
            throw new Error('Không thể tải thông báo. Vui lòng thử lại.')
          for (const item of result.items) {
            if (!item?.id || !Object.hasOwn(groupPresentation, item.type)) {
              console.warn('[Notifications] Ignoring unsupported group')
              continue
            }
            groups.set(item.id, item)
          }
          latestTotal = result.total
          if (page * 8 >= latestTotal) break
        }
        if (controller.signal.aborted) return
        setItems([...groups.values()])
        setTotal(latestTotal)
        console.info('[Notifications] Popup loaded', { count: groups.size })
      } catch (failure) {
        if (!controller.signal.aborted) {
          console.warn('[Notifications] Popup load failed')
          setError(failure.message)
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void loadGroups()
    /** Prevents closed or superseded lists from receiving pending responses. */
    return () => {
      console.debug('[Notifications] Cancelling popup load')
      controller.abort()
    }
  }, [open, pages, notificationRevision, retry])

  /** Closes notifications when workspace navigation changes. */
  useEffect(() => {
    console.debug('[Notifications] Closing popup after navigation')
    setOpen(false)
  }, [pathname, onNavigate])

  /** Supports dismissing the popup with an outside click or Escape. */
  useEffect(() => {
    if (!open) return
    console.debug('[Notifications] Listening for dismissal')
    /** Dismisses only interactions outside the notification controls. */
    function dismissOutside(event) {
      if (root.current?.contains(event.target)) return
      console.debug('[Notifications] Dismissing outside popup')
      setOpen(false)
    }
    /** Returns keyboard focus to the bell after Escape. */
    function dismissEscape(event) {
      if (event.key !== 'Escape') return
      console.debug('[Notifications] Dismissing with Escape')
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissEscape, true)
    return () => {
      console.debug('[Notifications] Removing dismissal listeners')
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissEscape, true)
    }
  }, [open])

  /** Opens a fresh first page or closes the current notification popup. */
  function togglePopup() {
    console.info('[Notifications] Toggling popup', { open: !open })
    setPages(1)
    setOpen(!open)
  }

  /** Marks one or all notifications read and opens the linked document or its fallback list. */
  async function readGroups(item) {
    if (operation.current) return
    console.info('[Notifications] Reading groups', { all: !item })
    operation.current = true
    setBusy(true)
    setError('')
    try {
      if (!item || !item.read) await markNotificationsRead(item?.id)
      void refreshSummary()
      if (item) {
        const { path, detailPath = path } = groupPresentation[item.type]
        const documentId = item.count === 1 && item.documentId
        const destination = documentId
          ? detailPath + '/' + encodeURIComponent(documentId)
          : path
        console.debug('[Notifications] Opening notification', {
          type: item.type,
          hasDocument: Boolean(documentId),
        })
        if (!documentId) {
          try {
            sessionStorage.removeItem(
              'involens:workspace-query:' + path.slice(1),
            )
          } catch {
            console.warn(
              '[Notifications] Could not clear saved destination filters',
            )
          }
        }
        setOpen(false)
        navigate(destination)
        onNavigate?.()
      } else {
        setRetry((value) => value + 1)
      }
      console.info('[Notifications] Read operation completed')
    } catch (failure) {
      console.warn('[Notifications] Read operation failed')
      setError(failure.message)
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  /** Requests the next eight groups without changing their read status. */
  function showMore() {
    console.debug('[Notifications] Showing more groups')
    setPages((value) => value + 1)
  }

  /** Retries notification loading after a failed request. */
  function retryLoading() {
    console.info('[Notifications] Retrying popup load')
    setRetry((value) => value + 1)
  }

  return (
    <div ref={root} className="shrink-0">
      <button
        ref={trigger}
        type="button"
        onClick={togglePopup}
        aria-label={`Thông báo, ${unreadCount} thông báo chưa đọc`}
        aria-expanded={open}
        aria-controls={panelId}
        className="relative flex size-9 items-center justify-center rounded-full border border-white/15 bg-black/20 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-live="polite"
            className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white"
          >
            {unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section
          id={panelId}
          aria-label="Thông báo"
          aria-busy={loading}
          style={{
            left: panelPosition?.left,
            top: panelPosition?.top,
            maxHeight: panelPosition?.maxHeight,
            visibility: panelPosition ? 'visible' : 'hidden',
          }}
          className="fixed z-50 flex w-[350px] max-w-[calc(100vw-1rem)] flex-col rounded-2xl border border-slate-200 bg-white text-[#193e35] shadow-[0_12px_40px_rgba(15,23,42,0.18)]"
        >
          <span
            aria-hidden="true"
            style={{ left: panelPosition?.pointer }}
            className="pointer-events-none absolute -top-[7px] size-3 -translate-x-1/2 rotate-45 border-l border-t border-slate-200 bg-white"
          />
          <header className="relative flex shrink-0 items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200 px-4 py-3">
            <h2 className="text-base font-semibold">Thông báo</h2>
            <button
              type="button"
              disabled={busy || unreadCount === 0}
              onClick={() => readGroups()}
              className="ml-auto rounded text-xs font-semibold text-emerald-700 hover:text-emerald-900 disabled:opacity-40"
            >
              Đánh dấu đã đọc
            </button>
            <button
              type="button"
              onClick={togglePopup}
              aria-label="Đóng thông báo"
              className="shrink-0 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          </header>
          <div className="min-h-0 max-h-[480px] overflow-y-auto overscroll-contain rounded-b-2xl">
            {error && (
              <div
                role="alert"
                className="bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}{' '}
                <button
                  type="button"
                  onClick={retryLoading}
                  className="underline"
                >
                  Thử lại
                </button>
              </div>
            )}
            {loading && (
              <p role="status" className="px-4 py-3 text-xs text-slate-500">
                Đang tải thông báo…
              </p>
            )}
            {!loading && !error && items.length === 0 && (
              <p className="px-4 py-6 text-sm text-slate-500">
                Chưa có thông báo.
              </p>
            )}
            {sections.map(
              (section) =>
                section.items.length > 0 && (
                  <section key={section.label} aria-label={section.label}>
                    <h3 className="border-b border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500">
                      {section.label}
                    </h3>
                    {section.items.map((item) => {
                      const {
                        label,
                        outcome,
                        icon: Icon,
                        color,
                      } = groupPresentation[item.type]
                      const filename = item.count === 1 && item.filename?.trim()
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busy || loading}
                          onClick={() => readGroups(item)}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 disabled:cursor-wait ${item.read ? 'bg-white hover:bg-slate-50' : 'bg-[#edf8f2] hover:bg-[#e0f2e8]'}`}
                        >
                          <span
                            className={`flex size-9 shrink-0 items-center justify-center rounded-full ${color}`}
                          >
                            <Icon size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold wrap-anywhere">
                              {filename ? (
                                <>
                                  <bdi>{filename}</bdi> {outcome}
                                </>
                              ) : (
                                label
                              )}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500">
                              {!filename && `${item.count} file · `}
                              {describeTime(item.updatedAt)}
                            </span>
                          </span>
                          {!item.read && (
                            <span className="mt-2 size-2 shrink-0 rounded-full bg-emerald-700">
                              <span className="sr-only">Chưa đọc</span>
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </section>
                ),
            )}
            {items.length < total && (
              <button
                type="button"
                disabled={loading || busy}
                onClick={showMore}
                className="w-full border-t border-slate-100 px-4 py-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
              >
                Xem thêm
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
