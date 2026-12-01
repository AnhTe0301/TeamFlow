'use client';
// [Thành viên 2] Nút chuyển ngôn ngữ VI / EN (SPEC 7.1).
// Ngôn ngữ được lưu vào localStorage bởi setLang() trong src/lib/i18n.js.
import { useT } from '@/lib/i18n';

const LANGS = ['vi', 'en'];

export default function LanguageSwitch() {
  const { t, lang, setLang } = useT();

  return (
    <div
      role="group"
      aria-label={t('nav.language')}
      className="inline-flex shrink-0 rounded-lg border bg-slate-100 p-0.5 text-xs font-semibold"
    >
      {LANGS.map((l) => {
        const active = lang === l;
        return (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={active}
            className={`rounded-md px-2.5 py-1 transition-colors ${
              active ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {l.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
