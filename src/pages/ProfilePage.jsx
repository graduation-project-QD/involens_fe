import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, CircleAlert, KeyRound, Mail, Save, UserRound, X } from 'lucide-react'
import { getMe, updateProfile } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import PageHeader from '../components/ui/PageHeader'

/** Displays the account creation date through whole seconds while preserving the API's time. */
function formatCreatedAt(createdAt) {
  console.debug('[Profile] Formatting account creation date', {
    hasCreatedAt: Boolean(createdAt),
  })
  if (!createdAt) return '—'
  return createdAt
    .replace(/^(\d{4})-(\d{2})-(\d{2})T/, '$3/$2/$1 ')
    .replace(/(\d{2}:\d{2}:\d{2})\.\d+/, '$1')
}

/** Displays the authenticated user's profile and saves changes to their full name. */
export default function ProfilePage() {
  console.debug('[Profile] Rendering personal profile')
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [fullName, setFullName] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const { updateProfile: syncProfile } = useAuth()

  /** Dismisses the profile error toast at the user's request. */
  function dismissError() {
    console.debug('[Profile] Error notification dismissed')
    setError('')
  }

  /** Automatically hides error feedback using the existing three-second toast behavior. */
  useEffect(() => {
    if (!error) return
    console.debug('[Profile] Scheduling error notification dismissal')
    /** Clears the displayed profile error after its notification interval. */
    function expireError() {
      console.debug('[Profile] Error notification automatically dismissed')
      setError('')
    }
    const timeout = window.setTimeout(expireError, 3000)
    /** Cancels dismissal when the error changes or the profile screen closes. */
    function cancelDismissal() {
      console.debug('[Profile] Clearing error notification timer')
      window.clearTimeout(timeout)
    }
    return cancelDismissal
  }, [error])

  /** Updates the name draft and clears feedback from the previous save. */
  function changeFullName(event) {
    console.debug('[Profile] Editing full name')
    setFullName(event.target.value)
    setError('')
    setNotice('')
  }

  /** Validates and saves the trimmed name, then synchronizes the displayed and stored identity. */
  async function saveProfile(event) {
    event.preventDefault()
    console.info('[Profile] Validating profile update')
    if (pending.current || !profile) return
    const name = fullName.trim()
    setError('')
    setNotice('')
    if (!name) {
      console.warn('[Profile] Full name is required')
      setError('Vui lòng nhập họ tên.')
      return
    }
    if (name === profile.fullName?.trim()) return
    pending.current = true
    setSaving(true)
    try {
      const updated = await updateProfile(name)
      syncProfile(updated)
      setProfile(updated)
      setFullName(updated.fullName)
      setNotice('Đã cập nhật thông tin tài khoản thành công.')
      console.info('[Profile] Profile saved successfully')
    } catch (failure) {
      console.error('[Profile] Profile update failed', { code: failure.code })
      setError(failure.message)
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  /** Retrieves the current user's identity and ignores responses after leaving the profile screen. */
  useEffect(() => {
    console.info('[Profile] Loading personal profile')
    let active = true

    /** Stores the returned profile and initializes the editable name while the screen is active. */
    function receiveProfile(data) {
      if (!active) return
      setProfile(data)
      setFullName(data.fullName ?? '')
      console.info('[Profile] Personal profile loaded')
    }

    /** Shows identity request failures using the shared API's error message. */
    function reportFailure(failure) {
      if (!active) return
      console.error('[Profile] Profile loading failed', { message: failure.message })
      setError(failure.message)
    }

    /** Ends loading feedback once the active identity request completes. */
    function finishLoading() {
      if (!active) return
      console.debug('[Profile] Profile request completed')
      setLoading(false)
    }

    getMe().then(receiveProfile).catch(reportFailure).finally(finishLoading)

    /** Prevents a completed request from updating a profile screen that has been closed. */
    function deactivateProfile() {
      console.debug('[Profile] Closing personal profile')
      active = false
    }
    return deactivateProfile
  }, [])

  return (
    <>
      <PageHeader
        title="Thông tin tài khoản"
        description="Cập nhật thông tin cá nhân hoặc đổi mật khẩu"
      />
      {loading && (
        <p role="status" className="py-6 text-sm text-slate-500">
          Đang tải dữ liệu...
        </p>
      )}
      {error && (
        <div role="alert" className="fixed right-4 top-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-lg">
          <CircleAlert size={20} className="shrink-0" aria-hidden="true" />
          <p className="min-w-0 break-words">{error}</p>
          <button type="button" onClick={dismissError} aria-label="Đóng thông báo" className="shrink-0 rounded p-1 hover:bg-red-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      {notice && <p role="status" className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {profile && (
          <section aria-label="Thông tin cá nhân" className="min-w-0 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
            <div aria-hidden="true" className="mx-auto flex h-[90px] w-[90px] items-center justify-center rounded-full bg-brand text-4xl font-semibold text-white">
              {profile.fullName?.trim().charAt(0).toLocaleUpperCase('vi-VN')}
            </div>
            <h2 className="mt-4 break-words text-lg font-semibold">{profile.fullName}</h2>
            <p className="mt-1 break-all text-sm text-slate-500">{profile.email}</p>
          </section>
        )}
        <div className="min-w-0 space-y-5 lg:col-start-2">
          {profile && (
            <form onSubmit={saveProfile} className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="border-b border-slate-200 pb-3 text-base font-semibold">Thông tin tài khoản</h2>
              <dl className="text-sm">
                <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 border-b border-slate-200 py-4 sm:grid-cols-[128px_minmax(0,1fr)]">
                  <dt className="flex items-center gap-3 text-slate-500"><Mail size={20} className="shrink-0" aria-hidden="true" />Email</dt>
                  <dd className="break-all font-medium">{profile.email}</dd>
                </div>
                <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 border-b border-slate-200 py-4 sm:grid-cols-[128px_minmax(0,1fr)]">
                  <dt className="flex items-center gap-3 text-slate-500"><UserRound size={20} className="shrink-0" aria-hidden="true" /><label htmlFor="profile-full-name">Họ tên</label></dt>
                  <dd><input id="profile-full-name" name="fullName" autoComplete="name" required value={fullName} onChange={changeFullName} disabled={saving} className="h-10 w-full rounded border border-slate-200 px-3 font-medium disabled:opacity-50" /></dd>
                </div>
                <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 py-4 sm:grid-cols-[128px_minmax(0,1fr)]">
                  <dt className="flex items-center gap-3 text-slate-500"><CalendarDays size={20} className="shrink-0" aria-hidden="true" />Ngày tạo</dt>
                  <dd className="break-words font-medium">{formatCreatedAt(profile.createdAt)}</dd>
                </div>
              </dl>
              <div className="mt-2 flex justify-end">
                <Button type="submit" disabled={saving || fullName.trim() === (profile.fullName?.trim() ?? '')}>
                  <Save size={16} aria-hidden="true" />
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </Button>
              </div>
            </form>
          )}
          <div className="flex justify-end">
            <Link to="/change-password" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand bg-white px-5 py-2 text-sm font-semibold text-brand transition-colors hover:bg-emerald-50">
              <KeyRound size={18} aria-hidden="true" />
              Đổi mật khẩu
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
