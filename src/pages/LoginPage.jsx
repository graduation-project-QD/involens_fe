import { useEffect, useRef, useState } from 'react'
import { requestRegistrationOtp } from '../api/auth'
import { Check, Eye, EyeOff, LoaderCircle, Search, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import extractionIllustration from '../../Hóa đơn giấy → dữ liệu@1x.png'

/** Checks the approved public registration password requirements without logging credentials. */
function isRegistrationPasswordValid(password) {
  const special = `!@#$%^&*()_+-=[]{};':"\\|,.<>/?`
  const valid =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    !/\s/.test(password) &&
    [...password].some((character) => special.includes(character))
  console.debug('[Registration] Password validation completed', { valid })
  return valid
}

/** Selects the registration feedback for either public endpoint. */
function registrationError(failure) {
  console.warn('[Registration] Request failed', { code: failure.code, status: failure.httpStatus })
  if (failure.httpStatus === 503) return 'Chưa gửi được email. Vui lòng thử lại.'
  switch (failure.code) {
    case 'EMAIL_ALREADY_EXISTS':
      return 'Email đã được đăng ký.'
    case 'PASSWORD_RECOVERY_RESEND_TOO_SOON':
      return 'Vui lòng chờ đủ 60 giây kể từ lần gửi mã thành công gần nhất.'
    case 'PASSWORD_RECOVERY_INVALID_OTP':
      return 'Mã không hợp lệ hoặc đã hết hạn. Nếu đã nhập sai 5 lần, vui lòng xin mã mới.'
    default:
      return failure.message
  }
}

/** Presents login and registration, validates public account details and displays backend failures. */
export default function LoginPage() {
  console.debug('[Login] Rendering login form')
  const { user, loading, error: sessionError, signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [mode, setMode] = useState('login')
  const isRegistering = mode === 'register'
  const [draft, setDraft] = useState(null)
  const [otp, setOtp] = useState('')
  const verifying = mode === 'otp'
  const [sending, setSending] = useState(false)
  const [now, setNow] = useState(Date.now)
  const deadlines = useRef(new Map())
  const deadline = deadlines.current.get(draft?.email) || 0
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  const expiresAt = deadline + 240_000
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000))
  /** Updates both countdowns from the last successful delivery. */
  useEffect(() => {
    if (!verifying) return
    console.debug('[Registration] Starting resend countdown')
    const timer = setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= expiresAt) {
        console.debug('[Registration] OTP lifetime elapsed')
        clearInterval(timer)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [expiresAt, verifying])
  /** Returns to the saved registration fields and discards the entered code. */
  function editRegistration() {
    console.info('[Registration] Returning to registration details')
    setMode('register')
    setOtp('')
    setError('')
  }
  /** Sends the current credentials and replaces the code only after successful delivery. */
  async function sendOtp(details) {
    if (busy) return
    const { email: address, password } = details
    if (Date.now() < (deadlines.current.get(address) || 0)) {
      console.info('[Registration] Resend delay still active')
      setError('Vui lòng chờ đủ 60 giây kể từ lần gửi mã thành công gần nhất.')
      return
    }
    console.info('[Registration] Starting OTP delivery')
    setBusy(true)
    setSending(true)
    setError('')
    try {
      await requestRegistrationOtp(address, password)
      const sentAt = Date.now()
      deadlines.current.set(address, sentAt + 60_000)
      setNow(sentAt)
      setDraft(details)
      setMode('otp')
      setOtp('')
      setShowPassword(false)
      console.info('[Registration] OTP delivery completed')
    } catch (failure) {
      setError(registrationError(failure))
    } finally {
      setSending(false)
      setBusy(false)
    }
  }
  /** Switches authentication forms and clears the previous form's feedback and password visibility. */
  function changeMode() {
    if (busy) return
    console.debug('[Login] Switching authentication form', { mode })
    setMode(isRegistering ? 'login' : 'register')
    setError('')
    setShowPassword(false)
    setDraft(null)
    setOtp('')
  }
  /** Toggles password visibility so the user can check the entered credentials. */
  function togglePasswordVisibility() {
    console.debug('[Login] Toggling password visibility')
    setShowPassword(!showPassword)
  }
  /** Validates and submits login or registration details, then resumes the requested protected screen. */
  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    console.info('[Login] Submitting authentication form', { mode })
    setError('')
    const form = new FormData(event.currentTarget)
    const credentials = verifying ? draft : {
      email: form.get('email').trim(),
      password: form.get('password'),
    }
    let registration
    if (isRegistering) {
      registration = {
        ...credentials,
        fullName: form.get('fullName').trim(),
        confirmPassword: form.get('confirmPassword'),
      }
      if (!registration.fullName || !registration.email) {
        console.warn('[Registration] Required account details are missing')
        setError('Vui lòng điền đầy đủ họ tên và email.')
        return
      }
      if (!isRegistrationPasswordValid(registration.password)) {
        console.warn('[Registration] Password requirements validation failed')
        setError(
          'Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, ký tự đặc biệt và không chứa khoảng trắng.',
        )
        return
      }
      if (registration.password !== registration.confirmPassword) {
        console.warn('[Registration] Password confirmation mismatch')
        setError('Mật khẩu xác nhận không khớp.')
        return
      }
      await sendOtp(registration)
      return
    }
    setBusy(true)
    try {
      if (verifying) await signUp({ ...draft, otp })
      else await signIn(credentials)
      console.info('[Login] Authentication completed', { mode })
      navigate(state?.returnTo || '/dashboard', { replace: true })
    } catch (failure) {
      console.warn('[Login] Authentication failed', {
        mode,
        code: failure.code,
      })
      setError(verifying ? registrationError(failure) : failure.message)
    } finally {
      setBusy(false)
    }
  }
  if (loading)
    return (
      <p role="status" className="p-8">
        Đang xác thực...
      </p>
    )
  if (user) return <Navigate to="/dashboard" replace />
  if (verifying) return (
    <main className="grid min-h-dvh place-items-center bg-[#f5f8f7] px-4 py-8">
      <section aria-labelledby="otp-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm sm:p-9">
        <ShieldCheck aria-hidden="true" className="mb-4 size-11 rounded-xl bg-emerald-50 p-3 text-brand" />
        <h1 id="otp-title" className="text-2xl font-bold">Xác thực OTP</h1>
        <p className="mt-2 break-words text-sm text-slate-600">Nhập mã gồm 6 chữ số đã gửi tới <strong>{draft.email.replace(/^[^@]+/, (name) => name[0] + '***')}</strong></p>
        <form onSubmit={handleSubmit} className="mt-6">
          <fieldset disabled={busy}>
            <label htmlFor="registration-otp" className="text-sm text-slate-600">Mã OTP</label>
            <div className="group relative mt-2">
              <input id="registration-otp" name="otp" autoFocus type="text" inputMode="numeric" autoComplete="one-time-code"
                required pattern="[0-9]{6}" maxLength={6} value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, ''))}
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0" />
              <div aria-hidden="true" className="grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }, (_, index) => (
                  <span key={index} className={`grid h-12 place-items-center rounded-lg border bg-slate-50 text-xl font-semibold ${index === Math.min(otp.length, 5) ? 'border-slate-200 group-focus-within:border-brand group-focus-within:ring-2 group-focus-within:ring-emerald-100' : 'border-slate-200'}`}>{otp[index]}</span>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-600">{remaining ? `Mã hết hạn sau ${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}` : 'Mã đã hết hạn. Vui lòng gửi lại mã.'}</p>
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <Button type="submit" disabled={busy || otp.length !== 6 || !remaining} className="mt-6 h-12 w-full">{busy && !sending ? 'Đang xác nhận...' : 'Xác nhận'}</Button>
            <div className="mt-5 text-right">
              <button type="button" onClick={() => sendOtp(draft)} disabled={busy || seconds > 0} className="text-sm font-semibold text-brand underline disabled:text-slate-500">{sending ? 'Đang gửi mã...' : seconds ? `Gửi lại mã sau ${seconds}s` : 'Gửi lại mã'}</button>
            </div>
            <p className="mt-4 text-center text-sm text-slate-600">
              <button type="button" onClick={editRegistration} className="font-semibold text-brand underline">Quay lại đăng ký</button>
            </p>
          </fieldset>
        </form>
      </section>
    </main>
  )
  return (
    <main className="grid min-h-dvh bg-[#f5f8f7] md:grid-cols-[1.1fr_1fr]">
      <section
        aria-label="Giới thiệu Involens"
        className="flex flex-col bg-[#141c2b] px-6 py-8 text-white sm:px-10 md:min-h-dvh md:px-8 lg:px-14 lg:py-12"
      >
        <div className="flex items-center gap-2.5 text-lg font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1ba780]">
            <Search size={19} aria-hidden="true" />
          </span>
          Involens
        </div>
        <div className="my-auto py-10 md:py-14">
          <h1 className="max-w-lg text-3xl font-bold leading-[1.15] tracking-tight lg:text-[42px]">
            Trích xuất dữ liệu từ hóa đơn giấy
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-slate-300">
            Tải ảnh hoặc PDF hóa đơn lên, Involens tự đọc và trích xuất các
            trường quan trọng để bạn kiểm tra và xuất ra dùng ngay.
          </p>
          {/* Crop the original image's top 130px containing its duplicate heading and description. */}
          <div className="mt-7 aspect-[1200/430] overflow-hidden rounded-xl">
            <img
              src={extractionIllustration}
              alt="Quy trình Involens chuyển hóa đơn giấy thành dữ liệu có cấu trúc bằng nhận dạng chữ, trích xuất trường và kiểm tra, duyệt."
              width="1200"
              height="560"
              className="block h-full w-full object-cover object-bottom"
            />
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-3 text-xs text-slate-300">
          <li className="flex items-center gap-1.5">
            <Check size={15} className="text-emerald-400" aria-hidden="true" />
            Tải lên ảnh hoặc PDF
          </li>
          <li className="flex items-center gap-1.5">
            <Check size={15} className="text-emerald-400" aria-hidden="true" />
            Tự động trích xuất
          </li>
          <li className="flex items-center gap-1.5">
            <Check size={15} className="text-emerald-400" aria-hidden="true" />
            Kiểm tra & xuất dữ liệu
          </li>
        </ul>
      </section>
      <section
        aria-label="Tài khoản Involens"
        className="flex items-center justify-center px-5 py-10 sm:px-10 md:px-7 lg:px-12"
      >
        <div className="w-full max-w-[400px] rounded-2xl bg-white p-6 shadow-[0_10px_40px_rgba(20,28,43,0.07)] sm:p-9">
          <div
            role="group"
            aria-label="Chọn đăng nhập hoặc đăng ký"
            className="grid grid-cols-2 rounded-lg bg-[#edf2f0] p-1 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={isRegistering ? changeMode : undefined}
              disabled={busy}
              aria-pressed={!isRegistering}
              className={`rounded-md px-3 py-2.5 disabled:opacity-50 ${!isRegistering ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={!isRegistering ? changeMode : undefined}
              disabled={busy}
              aria-pressed={isRegistering}
              className={`rounded-md px-3 py-2.5 disabled:opacity-50 ${isRegistering ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Đăng ký
            </button>
          </div>
          <h2 className="mt-6 text-2xl font-bold tracking-tight">
            {isRegistering ? 'Tạo tài khoản miễn phí' : 'Chào mừng trở lại'}
          </h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            {isRegistering
              ? 'Bắt đầu xử lý hóa đơn của bạn ngay hôm nay.'
              : 'Đăng nhập để tiếp tục xử lý hóa đơn của bạn.'}
          </p>
          {!isRegistering && state?.passwordReset && (
            <p role="status" className="mt-4 text-sm text-emerald-700">
              Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.
            </p>
          )}
          <form key={mode} onSubmit={handleSubmit} className="mt-6">
            <fieldset disabled={busy} className="space-y-4 disabled:opacity-70">
              {isRegistering && (
                <label className="block text-xs font-medium text-slate-700">
                  Họ và tên
                  <input
                    name="fullName"
                    defaultValue={draft?.fullName}
                    type="text"
                    autoComplete="name"
                    placeholder="Nguyễn Văn A"
                    required
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800 placeholder:text-slate-400"
                  />
                </label>
              )}
              <label className="block text-xs text-slate-500">
                Email
                <input
                  name="email"
                  defaultValue={isRegistering ? draft?.email : undefined}
                  type="email"
                  autoComplete={isRegistering ? 'email' : 'username'}
                  placeholder="ban@example.com"
                  required
                  className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800 placeholder:text-slate-400"
                />
              </label>
              <div>
                <label
                  htmlFor="password"
                  className="block text-xs text-slate-500"
                >
                  Mật khẩu
                </label>
                <div className="relative mt-2">
                  <input
                    id="password"
                    name="password"
                    defaultValue={isRegistering ? draft?.password : undefined}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      isRegistering ? 'new-password' : 'current-password'
                    }
                    placeholder={
                      isRegistering
                        ? 'Tạo mật khẩu của bạn'
                        : 'Nhập mật khẩu của bạn'
                    }
                    aria-describedby={
                      isRegistering ? 'password-requirements' : undefined
                    }
                    required
                    className="h-11 w-full rounded-lg border border-slate-200 pl-3 pr-11 text-sm text-slate-800 placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-pressed={showPassword}
                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {isRegistering && (
                  <p
                    id="password-requirements"
                    className="mt-2 text-xs leading-5 text-slate-500"
                  >
                    Ít nhất 8 ký tự, có chữ hoa, ký tự đặc biệt và không chứa
                    khoảng trắng.
                  </p>
                )}
              </div>
              {isRegistering && (
                <label className="block text-xs font-medium text-slate-700">
                  Xác nhận mật khẩu
                  <input
                    name="confirmPassword"
                    defaultValue={draft?.confirmPassword}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    required
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800 placeholder:text-slate-400"
                  />
                </label>
              )}
              {(error || (!isRegistering && sessionError)) && (
                <p role="alert" className="text-xs text-red-600">
                  {error || sessionError}
                </p>
              )}
              <Button
                type="submit"
                disabled={busy}
                aria-busy={busy}
                className="mt-2 h-11 w-full rounded-lg transition-[color,background-color,transform] duration-150 enabled:active:scale-[0.98] disabled:cursor-wait motion-reduce:transform-none motion-reduce:transition-none"
              >
                {busy && (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                )}
                {sending ? 'Đang gửi mã...' : busy
                  ? isRegistering
                    ? 'Đang tạo tài khoản...'
                    : 'Đang đăng nhập...'
                  : isRegistering
                    ? 'Đăng ký'
                    : 'Đăng nhập'}
              </Button>
            </fieldset>
          </form>
          {!isRegistering && !busy && (
            <p className="mt-4 text-right text-xs">
              <Link
                to="/forgot-password"
                className="font-semibold text-brand underline underline-offset-2"
              >
                Quên mật khẩu?
              </Link>
            </p>
          )}
          <p className="mt-5 text-center text-xs text-slate-500">
            {isRegistering ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <button
              type="button"
              onClick={changeMode}
              disabled={busy}
              className="font-semibold text-brand underline underline-offset-2 disabled:opacity-50"
            >
              {isRegistering ? 'Đăng nhập' : 'Đăng ký'}
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}
