'use client';
// [Thành viên 2] Thanh trên cùng (bản mẫu): ☰ (điện thoại), logo TF + "TeamFlow / <trang hiện tại>",
// ô tìm kiếm, ＋ tạo công việc nhanh, nút chat có số tin nhắc tên, sáng/tối, VI/EN, avatar (đăng xuất).
// Ở trang /login chỉ có logo + sáng/tối + VI/EN.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { signOut } from '@/services/authService';
import { useAppData } from './AppData';
import LanguageSwitch from './LanguageSwitch';
import ThemeSwitch, { iconButton } from './ThemeSwitch';
import SearchBox from './SearchBox';
import NotificationBell from './NotificationBell';
import CreateTaskModal from './CreateTaskModal';
import Avatar from './Avatar';
import { IconLogout, IconMenu, IconPlus } from './Icons';

export function Logo({ href = '/dashboard' }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 font-semibold text-fg">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-[11px] font-bold text-white">TF</span>
      <span className="hidden sm:inline">TeamFlow</span>
    </Link>
  );
}

export default function TopBar({ minimal = false, onOpenMenu }) {
  const { t } = useT();
  const pathname = usePathname();

  if (minimal) {
    return (
      <header className="sticky top-0 z-30 border-b bg-chrome/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <Logo href="/login" />
          <div className="flex items-center gap-2">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        </div>
      </header>
    );
  }

  return <FullTopBar pathname={pathname} onOpenMenu={onOpenMenu} t={t} />;
}

function FullTopBar({ pathname, onOpenMenu, t }) {
  const { projectById, projects, myId, roleIn, upsertTask } = useAppData();
  const [creating, setCreating] = useState(false);

  // Tên trang hiện tại cho "TeamFlow / ..."
  const projectId = pathname.startsWith('/project/') ? pathname.split('/')[2] : null;
  const crumb = projectId ? projectById[projectId]?.name ?? '' : pathname === '/dashboard' ? t('shell.home') : '';

  return (
    <header className="sticky top-0 z-30 border-b bg-chrome/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-4">
        <button type="button" onClick={onOpenMenu} className={`${iconButton} lg:hidden`} aria-label={t('shell.menu')}>
          <IconMenu className="h-[18px] w-[18px]" />
        </button>
        <Logo />
        {crumb && (
          <span className="hidden min-w-0 items-center gap-2 text-sm md:flex">
            <span className="text-muted">/</span>
            <span className="truncate font-medium text-fg">{crumb}</span>
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          <SearchBox className="hidden w-64 md:block xl:w-80" />
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={iconButton}
            title={t('action.create_task')}
            aria-label={t('action.create_task')}
            disabled={projects.length === 0}
          >
            <IconPlus className="h-[18px] w-[18px]" />
          </button>
          <NotificationBell />
          <span className="hidden sm:inline-flex">
            <ThemeSwitch />
          </span>
          <span className="hidden sm:inline-flex">
            <LanguageSwitch />
          </span>
          <UserMenu />
        </div>
      </div>
      {/* Điện thoại: ô tìm kiếm xuống dòng dưới */}
      <div className="border-t px-3 py-2 md:hidden">
        <SearchBox />
      </div>

      <CreateTaskModal
        open={creating}
        projects={projects}
        project={projectId ? projectById[projectId] : null}
        myId={myId}
        roleIn={roleIn}
        onClose={() => setCreating(false)}
        onCreated={upsertTask}
      />
    </header>
  );
}

function UserMenu() {
  const { t } = useT();
  const router = useRouter();
  const { me, isDemo } = useAppData();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      // Chưa có Supabase (dữ liệu mẫu) thì signOut báo lỗi, bỏ qua và vẫn về trang đăng nhập.
    }
    setOpen(false);
    router.push('/login');
  };

  const name = me?.full_name ?? '';
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex rounded-full" aria-label={name || t('nav.logout')}>
        <Avatar name={name || '?'} url={me?.avatar_url} size="md" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border bg-panel shadow-2xl">
          <div className="flex items-center gap-3 border-b px-4 py-3">
            <Avatar name={name || '?'} url={me?.avatar_url} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{name}</p>
              {isDemo && <p className="text-xs text-amber-600 dark:text-amber-300">{t('shell.demo_badge')}</p>}
            </div>
          </div>
          {/* Điện thoại: sáng/tối + ngôn ngữ nằm trong menu này */}
          <div className="flex items-center gap-2 border-b px-4 py-3 sm:hidden">
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
          <button type="button" onClick={handleSignOut} className="flex w-full items-center gap-2.5 px-4 py-3 text-sm text-fg-2 hover:bg-hover hover:text-red-500">
            <IconLogout className="h-4 w-4" />
            {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
