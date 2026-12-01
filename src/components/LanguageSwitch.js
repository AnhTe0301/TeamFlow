'use client';
// [Thành viên 2] Nút chuyển ngôn ngữ VI / EN (SPEC 7.1). Lưu lựa chọn bằng setLang() của src/lib/i18n.js.
import { useT } from '@/lib/i18n';

const LANGS = ['vi', 'en'];

export default function LanguageSwitch() {
  const { t, lang, setLang } = useT();

  return (
    <div role="group" aria-label={t('nav.language')} className="inline-flex h-9 shrink-0 overflow-hidden rounded-lg border bg-panel text-xs font-semibold">
      {LANGS.map((l) => {
        const active = lang === l;
        return (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={active}
            className={`px-2.5 transition-colors ${active ? 'bg-hover text-fg' : 'text-muted hover:text-fg'}`}
          >
            {l.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
