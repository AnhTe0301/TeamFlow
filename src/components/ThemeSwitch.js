'use client';
// [Thành viên 2] Nút đổi chế độ Sáng / Tối. Mặc định Tối (bản mẫu). Lưu lựa chọn vào localStorage 'teamflow_theme';
// src/app/layout.js đọc lại lựa chọn này trước khi vẽ trang để không bị nháy màu.
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { IconMoon, IconSun } from './Icons';

const KEY = 'teamflow_theme';

export default function ThemeSwitch({ className = '' }) {
  const { t } = useT();
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light');
    } catch {}
  };

  const label = dark ? t('shell.light_mode') : t('shell.dark_mode');
  return (
    <button type="button" onClick={toggle} title={label} aria-label={label} className={`${iconButton} ${className}`}>
      {dark ? <IconSun className="h-[18px] w-[18px]" /> : <IconMoon className="h-[18px] w-[18px]" />}
    </button>
  );
}

export const iconButton =
  'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-panel text-fg-2 transition-colors hover:bg-hover hover:text-fg';
