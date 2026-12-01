'use client';
// [Thành viên 2] Thanh trên cùng: logo, menu, người đang đăng nhập, đăng xuất, nút VI / EN.
// - Ở trang /login chỉ hiện logo + nút ngôn ngữ.
// - Đăng xuất gọi signOut() của authService; dù lỗi (VD đang chạy dữ liệu mẫu) vẫn về /login.
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { signOut } from '@/services/authService';
import LanguageSwitch from './LanguageSwitch';

// Lấy chữ cái đầu của tên để làm avatar khi không có ảnh.
function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function TopBar() {
  const { t } = useT();
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const isLoginPage = pathname === '/login';
  const fullName = user?.user_metadata?.full_name || user?.email || '';
  const avatarUrl = user?.user_metadata?.avatar_url || null;

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      // Chưa có Supabase (dữ liệu mẫu) thì signOut báo lỗi, bỏ qua và vẫn về trang đăng nhập.
    }
    setSigningOut(false);
    router.push('/login');
  };

  const navLink = (href, label) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return (
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={isLoginPage ? '/login' : '/dashboard'}
            className="flex shrink-0 items-center gap-2 text-lg font-bold text-indigo-600"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white">
              T
            </span>
            {t('app.name')}
          </Link>
          {!isLoginPage && <nav className="hidden sm:block">{navLink('/dashboard', t('nav.dashboard'))}</nav>}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {!isLoginPage && fullName && (
            <div className="flex min-w-0 items-center gap-2" title={fullName}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {initials(fullName)}
                </span>
              )}
              <span className="hidden max-w-40 truncate text-sm text-slate-700 md:inline">{fullName}</span>
            </div>
          )}

          <LanguageSwitch />

          {!isLoginPage && (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              {t('nav.logout')}
            </button>
          )}
        </div>
      </div>

      {/* Điện thoại: menu xuống dòng riêng cho dễ bấm */}
      {!isLoginPage && (
        <nav className="flex gap-1 border-t px-4 py-1.5 sm:hidden">{navLink('/dashboard', t('nav.dashboard'))}</nav>
      )}
    </header>
  );
}
