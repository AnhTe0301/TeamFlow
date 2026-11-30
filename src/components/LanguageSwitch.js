'use client';
// [Thành viên 2] Nút VI / EN (SPEC 7.1).
import { useT } from '@/lib/i18n';

export default function LanguageSwitch() {
  const { lang, setLang } = useT();
  return (
    <div className="flex overflow-hidden rounded border text-xs">
      {['vi', 'en'].map((l) => (
        <button key={l} onClick={() => setLang(l)}
          className={`px-2 py-1 ${lang === l ? 'bg-indigo-600 text-white' : 'bg-white'}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
