'use client';
// [Thành viên 2] Thanh trên cùng (bản tạm).
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import LanguageSwitch from './LanguageSwitch';

export default function TopBar() {
  const { t } = useT();
  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between p-4">
        <Link href="/dashboard" className="font-bold text-indigo-600">{t('app.name')}</Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/dashboard">{t('nav.dashboard')}</Link>
          <Link href="/login">{t('nav.logout')}</Link>
          <LanguageSwitch />
        </nav>
      </div>
    </header>
  );
}
