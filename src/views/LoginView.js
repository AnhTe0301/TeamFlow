'use client';
// [Thành viên 2] Trang đăng nhập (SPEC 8.2):
//  1) Chưa đăng nhập → form Đăng nhập / Đăng ký (email, mật khẩu, họ tên) qua authService.
//  2) Đã đăng nhập  → Tạo nhóm mới hoặc Vào nhóm bằng mã mời (projectService), xong chuyển vào nhóm.
// Biết ai đang đăng nhập bằng useAuth(). Mọi chữ qua t(...). Không gọi Supabase trực tiếp.
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { signIn, signUp, signOut, getSession } from '@/services/authService';
import { createProject, joinProject } from '@/services/projectService';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITE_RE = /^TF-\d{4}$/;
const MIN_PASSWORD = 6;

// Đổi lỗi từ service thành câu hiển thị (SPEC 4.1: lỗi là mã tiếng Anh → t('errors.<mã>')).
function useErrorText() {
  const { t } = useT();
  return (err, overrides = {}) => {
    const code = typeof err === 'string' ? err : err?.code || err?.message || '';
    if (overrides[code]) return t(overrides[code]);
    if (code === 'not_implemented') return t('login.not_ready');
    const key = 'errors.' + code;
    const text = t(key);
    return text === key ? t('login.err_generic') : text; // không có khóa → câu chung
  };
}

export default function LoginView() {
  const { t } = useT();
  const { user, loading } = useAuth();
  const [justSignedIn, setJustSignedIn] = useState(false);

  if (loading) {
    return <p className="mt-16 text-center text-sm text-slate-500">{t('login.loading')}</p>;
  }

  const loggedIn = Boolean(user) || justSignedIn;

  return (
    <div className="mx-auto mt-6 max-w-md sm:mt-12">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('app.name')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('login.subtitle')}</p>
      </div>
      {loggedIn ? (
        <ProjectSetup user={user} onSwitchAccount={() => setJustSignedIn(false)} />
      ) : (
        <AuthForm onSignedIn={() => setJustSignedIn(true)} />
      )}
    </div>
  );
}

// ---------------- Bước 1: Đăng nhập / Đăng ký ----------------
function AuthForm({ onSignedIn }) {
  const { t } = useT();
  const errorText = useErrorText();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const isSignup = mode === 'signup';

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  const validate = () => {
    if (isSignup && !fullName.trim()) return t('login.err_full_name');
    if (!EMAIL_RE.test(email.trim())) return t('login.err_email');
    if (password.length < MIN_PASSWORD) return t('login.err_password');
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const invalid = validate();
    if (invalid) return setError(invalid);

    setBusy(true);
    try {
      if (isSignup) {
        await signUp(email.trim(), password, fullName.trim());
        // Supabase có thể bắt xác nhận email: chưa có phiên → nhắc kiểm tra email rồi đăng nhập.
        const session = await getSession();
        if (session) {
          onSignedIn();
        } else {
          setInfo(t('login.check_email'));
          setMode('signin');
          setPassword('');
        }
      } else {
        await signIn(email.trim(), password);
        onSignedIn();
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const tabClass = (active) =>
    `flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
      active ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
    }`;

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-sm">
      <div className="mb-5 flex rounded-lg bg-slate-100 p-1" role="tablist">
        <button type="button" role="tab" aria-selected={!isSignup} className={tabClass(!isSignup)} onClick={() => switchMode('signin')}>
          {t('login.signin_tab')}
        </button>
        <button type="button" role="tab" aria-selected={isSignup} className={tabClass(isSignup)} onClick={() => switchMode('signup')}>
          {t('login.signup_tab')}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {isSignup && (
          <Field label={t('login.full_name')} htmlFor="full_name">
            <input
              id="full_name"
              className={inputClass}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
            />
          </Field>
        )}

        <Field label={t('login.email')} htmlFor="email">
          <input
            id="email"
            type="email"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('login.email_placeholder')}
            autoComplete="email"
          />
        </Field>

        <Field label={t('login.password')} htmlFor="password" hint={isSignup ? t('login.password_hint') : ''}>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={inputClass + ' pr-14'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              {showPassword ? t('login.hide_password') : t('login.show_password')}
            </button>
          </div>
        </Field>

        {error && <Alert type="error">{error}</Alert>}
        {info && <Alert type="info">{info}</Alert>}

        <button type="submit" disabled={busy} className={primaryButton + ' w-full'}>
          {busy ? t('login.processing') : isSignup ? t('login.submit_signup') : t('login.submit_signin')}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        {t('login.or')}
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <Link href="/dashboard" className={secondaryButton + ' block w-full text-center'}>
        {t('login.demo')}
      </Link>
    </div>
  );
}

// ---------------- Bước 2: Tạo nhóm / Vào nhóm ----------------
function ProjectSetup({ user, onSwitchAccount }) {
  const { t } = useT();
  const router = useRouter();
  const errorText = useErrorText();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(''); // '' | 'create' | 'join'
  const [createError, setCreateError] = useState('');
  const [joinError, setJoinError] = useState('');

  const displayName = user?.user_metadata?.full_name || user?.email || '';

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (!name.trim()) return setCreateError(t('login.err_project_name'));
    setBusy('create');
    try {
      const project = await createProject(name.trim());
      router.push(`/project/${project.id}`);
    } catch (err) {
      setCreateError(errorText(err));
      setBusy('');
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoinError('');
    const normalized = code.trim().toUpperCase();
    if (!INVITE_RE.test(normalized)) return setJoinError(t('login.err_invite_code'));
    setBusy('join');
    try {
      const project = await joinProject(normalized);
      router.push(`/project/${project.id}`);
    } catch (err) {
      setJoinError(errorText(err, { not_found: 'login.err_invite_not_found' }));
      setBusy('');
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await signOut();
    } catch {
      // Chưa có Supabase thì bỏ qua.
    }
    onSwitchAccount();
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        {displayName && <p className="font-semibold text-slate-800">{t('login.welcome', { name: displayName })}</p>}
        <p className="text-sm text-slate-500">{t('login.project_step')}</p>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm" noValidate>
        <div>
          <h2 className="font-semibold text-slate-900">{t('login.create_project')}</h2>
          <p className="text-xs text-slate-500">{t('login.create_hint')}</p>
        </div>
        <Field label={t('login.project_name')} htmlFor="project_name">
          <input
            id="project_name"
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('login.project_name_placeholder')}
          />
        </Field>
        {createError && <Alert type="error">{createError}</Alert>}
        <button type="submit" disabled={busy !== ''} className={primaryButton + ' w-full'}>
          {busy === 'create' ? t('login.processing') : t('login.create_submit')}
        </button>
      </form>

      <form onSubmit={handleJoin} className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm" noValidate>
        <div>
          <h2 className="font-semibold text-slate-900">{t('login.join_project')}</h2>
          <p className="text-xs text-slate-500">{t('login.join_hint')}</p>
        </div>
        <Field label={t('login.invite_code')} htmlFor="invite_code">
          <input
            id="invite_code"
            className={inputClass + ' font-mono uppercase tracking-wider'}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="TF-1234"
            maxLength={7}
            autoComplete="off"
          />
        </Field>
        {joinError && <Alert type="error">{joinError}</Alert>}
        <button type="submit" disabled={busy !== ''} className={primaryButton + ' w-full'}>
          {busy === 'join' ? t('login.processing') : t('login.join_submit')}
        </button>
      </form>

      <div className="flex flex-col items-center gap-2 pt-1 text-sm">
        <Link href="/dashboard" className="font-medium text-indigo-600 hover:underline">
          {t('login.go_dashboard')} →
        </Link>
        <button type="button" onClick={handleSwitchAccount} className="text-slate-500 hover:text-slate-800">
          {t('login.switch_account')}
        </button>
      </div>
    </div>
  );
}

// ---------------- Thành phần nhỏ dùng chung trong file ----------------
const inputClass =
  'w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';
const primaryButton =
  'rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60';
const secondaryButton =
  'rounded-lg border px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

function Alert({ type, children }) {
  const style = type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700';
  return (
    <p role={type === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${style}`}>
      {children}
    </p>
  );
}