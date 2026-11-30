'use client';
// [Tech Lead] Song ngữ (SPEC 7). Dùng: const { t, lang, setLang, formatDate, formatPercent } = useT();
import { createContext, useContext, useEffect, useState } from 'react';
import vi from '@/locales/vi';
import en from '@/locales/en';

const DICTS = { vi, en };
const STORAGE_KEY = 'teamflow_lang';

// Hàm thuần, server cũng dùng được: translate('vi', 'bot.task_created', { name, title })
export function translate(lang, key, params = {}) {
  const text = DICTS[lang]?.[key] ?? vi[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}

const LangContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState('vi');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'vi' || saved === 'en') setLangState(saved);
    } catch {}
  }, []);

  const setLang = (next) => {
    setLangState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  };

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

export function useT() {
  const { lang, setLang } = useContext(LangContext);
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  const t = (key, params) => translate(lang, key, params);

  // SPEC 7.2: vi → dd/MM/yyyy HH:mm; en → MMM d, yyyy h:mm a. Luôn theo giờ VN.
  const formatDate = (iso) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: 'short', day: 'numeric',
        hour: 'numeric', minute: '2-digit', hour12: lang !== 'vi',
      }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])
    );
    if (lang === 'en') return `${p.month} ${p.day}, ${p.year} ${p.hour}:${p.minute} ${p.dayPeriod}`;
    const num = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(new Date(iso)); // "dd/mm/yyyy, HH:mm"
    return num.replace(',', '');
  };

  // SPEC 7.2: 1 chữ số thập phân, vi dùng dấu phẩy.
  const formatPercent = (n) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n) + '%';

  return { t, lang, setLang, formatDate, formatPercent };
}
