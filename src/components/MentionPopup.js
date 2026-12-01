'use client';
// [Thành viên 2] Popup chọn thành viên khi gõ @ trong chat (SPEC 2.6 mục 1).
// Hệ thống nhận diện người bằng id chọn ở đây, không bằng tên gõ tay.
import { useT } from '@/lib/i18n';
import Avatar from './Avatar';

// So khớp không phân biệt hoa thường và dấu: "chi" khớp "Lê Minh Chi", "dung" khớp "Dũng"
export function normalizeText(s = '') {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

export function filterMembers(members, query) {
  const q = normalizeText(query.trim());
  return members.filter((m) => normalizeText(m.full_name).includes(q));
}

export default function MentionPopup({ members, activeIndex, onSelect, onHover }) {
  const { t } = useT();

  return (
    <div className="absolute bottom-full left-0 z-20 mb-2 w-72 overflow-hidden rounded-xl border bg-white shadow-lg">
      {members.length === 0 ? (
        <p className="px-3 py-2 text-sm text-slate-500">{t('chat.no_members')}</p>
      ) : (
        <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
          {members.map((m, i) => (
            <li key={m.user_id} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                // onMouseDown thay cho onClick để ô nhập không bị mất focus trước khi chọn
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(m);
                }}
                onMouseEnter={() => onHover?.(i)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${i === activeIndex ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
              >
                <Avatar name={m.full_name} url={m.avatar_url} size="sm" />
                <span className="flex-1 truncate font-medium text-slate-800">{m.full_name}</span>
                <span className="text-xs text-slate-400">{t('role.' + m.role)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}