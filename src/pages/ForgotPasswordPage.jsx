import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, KeyRound, LoaderCircle } from 'lucide-react'
import { forgotPassword, resetPassword } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'

const resendDelay = 60_000
const inputClass =
  'mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-800'

/** Validates recovery credentials against the backend contract without logging their values. */
function validateRecovery(otp, password, confirmation) {
  console.debug('[Recovery] Validating recovery credentials')
  if (!/^[0-9]{6}$/.test(otp)) return 'OTP phải gồm đúng 6 chữ số.'
  const special = `!@#$%^&*()_+-=[]{};':"\\|,.<>/?`
  let hasSpecial = false
  for (const character of password) {
    if (special.includes(character)) hasSpecial = true
  }
  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    /\s/.test(password) ||
    !hasSpecial
  )
    return 'Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, ký tự đặc biệt và không chứa khoảng trắng.'
  if (password !== confirmation) return 'Mật khẩu xác nhận không khớp.'
  return ''
}

/** Guides public password recovery through email, OTP and password replacement. */
export default function ForgotPasswordPage() {
  console.debug('[Recovery] Rendering recovery form')
  const navigate = useNavigate()
  const { completePasswordRecovery } = useAuth()
  const [email, setEmail] = useState('')
  const [step, setStep] = useState('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [remaining, setRemaining] = useState(0)
  const deadline = useRef(0)
  const pending = useRef(false)
  const mounted = useRef(false)
  const successDialog = useRef(null)
  const [otp, setOtp] = useState('')

  /** Keeps the resend countdown aligned with elapsed time and ignores results after leaving the page. */
  useEffect(() => {
    console.debug('[Recovery] Starting recovery lifecycle')
    mounted.current = true
    /** Updates the advisory resend delay; the backend remains authoritative. */
    function updateCountdown() {
      const seconds = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      )
      setRemaining(seconds)
      if (deadline.current && seconds === 0) {
        console.debug('[Recovery] Resend countdown completed')
        deadline.current = 0
      }
    }
    const timer = window.setInterval(updateCountdown, 1000)
    /** Stops recovery UI updates when the user leaves this screen. */
    return () => {
      console.debug('[Recovery] Stopping recovery lifecycle')
      mounted.current = false
      window.clearInterval(timer)
    }
  }, [])

  /** Requests initial or replacement instructions and starts the documented advisory cooldown. */
  async function sendInstructions(targetEmail) {
    if (pending.current || Date.now() < deadline.current) return
    console.info('[Recovery] Starting OTP request')
    pending.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await forgotPassword(targetEmail)
      if (!mounted.current) return
      setEmail(targetEmail)
      setStep('reset')
      deadline.current = Date.now() + resendDelay
      setRemaining(60)
      setOtp('')
      setNotice('Vui lòng kiểm tra hộp thư hoặc vào mục thư rác')
      console.info('[Recovery] OTP request processed')
    } catch (failure) {
      console.warn('[Recovery] OTP request failed', { code: failure.code })
      if (mounted.current) setError(failure.message)
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }
  }

  /** Sends recovery instructions for the browser-validated email address. */
  function submitEmail(event) {
    event.preventDefault()
    console.info('[Recovery] Submitting recovery email')
    const targetEmail = new FormData(event.currentTarget).get('email').trim()
    if (!targetEmail) {
      console.warn('[Recovery] Missing email')
      setError('Vui lòng nhập email.')
      return
    }
    void sendInstructions(targetEmail)
  }

  /** Requests another OTP for the email selected in the first step. */
  function resendInstructions() {
    console.info('[Recovery] Resend selected')
    void sendInstructions(email)
  }

  /** Returns to email entry while retaining any active advisory resend delay. */
  function changeEmail() {
    if (pending.current) return
    console.info('[Recovery] Returning to email entry')
    setStep('email')
    setError('')
    setNotice('')
  }

  /** Opens login after the user acknowledges the successful password reset. */
  function openLogin() {
    console.info('[Recovery] Password reset acknowledged')
    navigate('/login', { replace: true })
  }

  /** Keeps the confirmation visible until the user chooses to open login. */
  function keepConfirmationOpen(event) {
    console.debug('[Recovery] Awaiting reset acknowledgement')
    event.preventDefault()
  }

  /** Validates the new password, clears revoked credentials and shows confirmation. */
  async function submitReset(event) {
    event.preventDefault()
    if (pending.current) return
    console.info('[Recovery] Starting password reset')
    const form = event.currentTarget
    const values = new FormData(form)
    const body = {
      email,
      otp: values.get('otp'),
      newPassword: values.get('newPassword'),
      confirmPassword: values.get('confirmPassword'),
    }
    const validationError = validateRecovery(
      body.otp,
      body.newPassword,
      body.confirmPassword,
    )
    setError(validationError)
    setNotice('')
    if (validationError) {
      console.warn('[Recovery] Recovery credentials failed validation')
      return
    }
    pending.current = true
    setBusy(true)
    try {
      await resetPassword(body)
      completePasswordRecovery()
      console.info('[Recovery] Password reset completed')
      if (mounted.current) {
        form.reset()
        setOtp('')
        successDialog.current.showModal()
      }
    } catch (failure) {
      console.warn('[Recovery] Password reset failed', { code: failure.code })
      if (mounted.current) setError(failure.message)
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f5f8f7] px-5 py-10">
      <section
        aria-labelledby="recovery-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-[0_10px_40px_rgba(20,28,43,0.07)] sm:p-9"
      >
        <div className="mb-6 flex items-center gap-2 font-bold text-brand">
          <KeyRound size={22} aria-hidden="true" /> Involens
        </div>
        <h1 id="recovery-title" className="text-2xl font-bold">
          {step === 'email' ? 'Quên mật khẩu?' : 'Đặt lại mật khẩu'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {step === 'email'
            ? 'Nhập email tài khoản để yêu cầu mã khôi phục mật khẩu.'
            : `Nhập mã OTP nhận được qua email ${email}. Mã có hiệu lực 5 phút và chỉ dùng một lần.`}
        </p>
        <form
          key={step}
          onSubmit={step === 'email' ? submitEmail : submitReset}
          className="mt-6"
        >
          <fieldset disabled={busy} className="space-y-4 disabled:opacity-70">
            {step === 'email' ? (
              <label className="block text-sm font-medium">
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={email}
                  required
                  className={inputClass}
                  placeholder="ban@example.com"
                />
              </label>
            ) : (
              <>
                <label className="block text-sm font-medium">
                  Mã OTP
                  <span className="group relative mt-2 block">
                    <input
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, ''))}
                    className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
                    aria-describedby="otp-help"
                  />
                    <span aria-hidden="true" className="grid grid-cols-6 gap-2">
                      {Array.from({ length: 6 }, (_, index) => (
                        <span
                          key={index}
                          className={`grid aspect-square place-items-center rounded-lg border border-blue-100 bg-[#e9effa] text-lg font-semibold text-slate-900 ${index === Math.min(otp.length, 5) ? 'group-focus-within:ring-2 group-focus-within:ring-brand' : ''}`}
                        >
                          {otp[index]}
                        </span>
                      ))}
                    </span>
                  </span>
                </label>
                <p id="otp-help" className="text-xs leading-5 text-slate-500">
                  Nhập sai 5 lần hoặc mã hết hạn thì bạn cần yêu cầu mã mới.
                </p>
                <label className="block text-sm font-medium">
                  Mật khẩu mới
                  <input
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={inputClass}
                    aria-describedby="recovery-password-rules"
                  />
                </label>
                <p
                  id="recovery-password-rules"
                  className="text-xs leading-5 text-slate-500"
                >
                  Ít nhất 8 ký tự, có chữ hoa, ký tự đặc biệt, không chứa khoảng
                  trắng và khác mật khẩu hiện tại.
                </p>
                <label className="block text-sm font-medium">
                  Xác nhận mật khẩu mới
                  <input
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    className={inputClass}
                  />
                </label>
              </>
            )}
            {notice && (
              <p role="status" className="text-sm text-slate-500">
                {notice}
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={busy || (step === 'email' && remaining > 0)}
              aria-busy={busy}
              className="h-11 w-full rounded-lg"
            >
              {busy && (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}
              {busy
                ? 'Đang xử lý...'
                : step === 'email'
                  ? 'Gửi mã OTP'
                  : 'Đặt lại mật khẩu'}
            </Button>
            {remaining > 0 && (
              <p className="text-center text-xs text-slate-500">
                Có thể gửi lại yêu cầu sau {remaining} giây.
              </p>
            )}
            {step === 'reset' && (
              <div className="flex justify-between gap-4 text-sm">
                <button
                  type="button"
                  onClick={resendInstructions}
                  disabled={busy || remaining > 0}
                  className="font-semibold text-brand underline disabled:opacity-50"
                >
                  Gửi lại OTP
                </button>
                <button
                  type="button"
                  onClick={changeEmail}
                  disabled={busy}
                  className="text-slate-600 underline disabled:opacity-50"
                >
                  Đổi email
                </button>
              </div>
            )}
          </fieldset>
        </form>
        <Link
          to="/login"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Quay lại đăng nhập
        </Link>
      </section>
      <dialog
        ref={successDialog}
        onCancel={keepConfirmationOpen}
        aria-labelledby="reset-success-title"
        aria-describedby="reset-success-description"
        className="fixed inset-0 m-auto w-[calc(100%-2.5rem)] max-w-md rounded-3xl bg-white p-7 text-center text-slate-900 shadow-2xl backdrop:bg-slate-900/35 backdrop:backdrop-blur-sm sm:p-9"
      >
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-700">
          <Check size={34} strokeWidth={3} aria-hidden="true" />
        </div>
        <h2 id="reset-success-title" className="mt-6 text-2xl font-bold">
          Đặt lại mật khẩu thành công
        </h2>
        <p id="reset-success-description" className="mt-3 text-sm leading-6 text-slate-600">
          Mật khẩu của bạn đã được cập nhật. Vui lòng đăng nhập bằng mật khẩu mới.
        </p>
        <Button onClick={openLogin} className="mt-7 h-12 w-full">
          Đăng nhập ngay
        </Button>
      </dialog>
    </main>
  )
}
