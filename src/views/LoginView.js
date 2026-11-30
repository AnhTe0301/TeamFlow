'use client';
// [Thành viên 2] Trang đăng nhập (bản tạm). Cần làm: đăng nhập/đăng ký thật, tạo nhóm, nhập mã mời.
import Link from 'next/link';
import { useT } from '@/lib/i18n';

export default function LoginView() {
  const { t } = useT();
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-3 rounded border bg-white p-6">
      <h1 className="text-xl font-bold">{t('login.title')}</h1>
      <input className="w-full rounded border p-2" placeholder={t('login.email')} />
      <input className="w-full rounded border p-2" type="password" placeholder={t('login.password')} />
      <Link href="/dashboard" className="block rounded bg-indigo-600 p-2 text-center text-white">
        {t('login.demo')}
      </Link>
      <p className="text-xs text-slate-500">{t('placeholder.note')}</p>
    </div>
  );
}
