'use client';
// [Thành viên 2] Dòng thời gian công việc (SPEC 2.1, 3 bảng task_updates).
// - Sắp xếp cũ → mới (đúng thứ tự service trả về).
// - Tiền tố [RESET_SUBMIT] / [AUTO_APPROVE] đổi thành nhãn theo từ điển (tag.*), phần còn lại là nội dung.
// - Bản ghi `edit`: nội dung "YYYY-MM-DD → YYYY-MM-DD" hiển thị thành ngày theo ngôn ngữ.
// - user = null → "Hệ thống". File trong Storage mở qua link tạm 1 giờ (getFileUrl).
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { getFileUrl } from '@/lib/storage';
import Avatar from './Avatar';

const PREFIXES = {
  '[RESET_SUBMIT]': { key: 'tag.reset_submit', style: 'bg-red-100 text-red-700' },
  '[AUTO_APPROVE]': { key: 'tag.auto_approve', style: 'bg-slate-200 text-slate-700' },
};

const DOT = {
  update: 'bg-sky-500',
  submit: 'bg-violet-500',
  approve: 'bg-emerald-500',
  request_changes: 'bg-orange-500',
  edit: 'bg-slate-400',
};

// Tách tiền tố đặc biệt ra khỏi nội dung
function splitPrefix(content = '') {
  for (const prefix of Object.keys(PREFIXES)) {
    if (content.startsWith(prefix)) return { tag: PREFIXES[prefix], text: content.slice(prefix.length).trim() };
  }
  return { tag: null, text: content };
}

// 'YYYY-MM-DD' → '05/12/2026' (vi) hoặc 'Dec 5, 2026' (en)
export function formatDay(ymd, lang) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (lang === 'en') {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  }
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

// Tên file từ đường dẫn Storage "{project_id}/{uuid}-{tên_file}" → "tên_file"
export function fileNameFromPath(path = '') {
  const last = path.split('/').pop() ?? '';
  return last.replace(/^[0-9a-f-]{36}-/i, '') || last;
}

function Attachment({ url }) {
  const { t } = useT();
  const [error, setError] = useState(false);
  const isLink = /^https?:\/\//i.test(url);

  if (isLink) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-indigo-600 hover:underline">
        🔗 {t('detail.open_link')}
      </a>
    );
  }

  const open = async () => {
    setError(false);
    try {
      const signed = await getFileUrl(url);
      window.open(signed, '_blank', 'noopener,noreferrer');
    } catch {
      setError(true); // chưa có Supabase (dữ liệu mẫu) hoặc hết quyền
    }
  };

  return (
    <span className="mt-1 inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={open} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
        📎 {fileNameFromPath(url)}
      </button>
      {error && <span className="text-xs text-red-600">{t('detail.file_error')}</span>}
    </span>
  );
}

export default function TaskTimeline({ updates = [] }) {
  const { t, lang, formatDate } = useT();

  if (updates.length === 0) {
    return <p className="text-sm text-slate-500">{t('detail.no_updates')}</p>;
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-slate-100 pl-5">
      {updates.map((u) => {
        const { tag, text } = splitPrefix(u.content);
        const name = u.user?.full_name ?? t('detail.system');

        let body = text;
        if (u.action_type === 'edit') {
          const [from, to] = text.split('→').map((s) => s.trim());
          body = to ? `${formatDay(from, lang)} → ${formatDay(to, lang)}` : text;
        }

        return (
          <li key={u.id} className="relative">
            <span className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full ring-4 ring-white ${DOT[u.action_type] ?? 'bg-slate-400'}`} />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {u.user ? <Avatar name={name} size="sm" /> : <span className="text-base leading-none">⚙️</span>}
              <span className="font-medium text-slate-800">{name}</span>
              <span className="text-slate-500">· {t('action.' + u.action_type)}</span>
              {tag && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tag.style}`}>{t(tag.key)}</span>}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{formatDate(u.created_at)}</p>
            {body && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{body}</p>}
            {u.attachment_url && <Attachment url={u.attachment_url} />}
          </li>
        );
      })}
    </ol>
  );
}