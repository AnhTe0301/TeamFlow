'use client';
// [Thành viên 2] Nút chat + số đỏ: số tin nhắc tên bạn (@Tên) và tin Bot nói về bạn (việc mới giao cho bạn...)
// kể từ lần bạn mở danh sách gần nhất. Database không lưu "đã đọc", nên mốc "đã xem" lưu tạm trên máy
// (localStorage 'teamflow_seen_at'). Bấm một tin để mở đúng nhóm.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAppData } from './AppData';
import { ProjectDot } from './TaskCard';
import Avatar from './Avatar';
import { IconChat } from './Icons';
import { iconButton } from './ThemeSwitch';

const KEY = 'teamflow_seen_at';

export default function NotificationBell() {
  const { t, formatDate } = useT();
  const router = useRouter();
  const { messages, me, myId, projectById, colorOf } = useAppData();
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState('');
  const [highlightAfter, setHighlightAfter] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    try {
      setSeenAt(localStorage.getItem(KEY) ?? '');
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items = useMemo(() => {
    const name = me?.full_name;
    if (!name) return [];
    return messages
      .filter((m) => m.sender?.id !== myId) // bỏ tin của chính mình
      .filter((m) => (m.sender ? m.content.includes('@' + name) : m.content.includes(name)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 20);
  }, [messages, me, myId]);

  const unread = items.filter((m) => !seenAt || m.created_at > seenAt).length;

  const toggle = () => {
    if (!open) {
      setHighlightAfter(seenAt);
      const now = new Date().toISOString();
      setSeenAt(now);
      try {
        localStorage.setItem(KEY, now);
      } catch {}
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={boxRef} className="relative">
      <button type="button" onClick={toggle} className={iconButton} title={t('shell.notifications')} aria-label={t('shell.notifications')}>
        <IconChat className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-panel shadow-2xl">
          <p className="border-b px-4 py-3 text-sm font-semibold text-fg">{t('shell.notifications')}</p>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">{t('shell.no_notifications')}</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {items.map((m) => {
                const isNew = !highlightAfter || m.created_at > highlightAfter;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(`/project/${m.project_id}${m.linked_task_id ? `?task=${m.linked_task_id}` : ''}`);
                      }}
                      className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-hover"
                    >
                      {m.sender ? (
                        <Avatar name={m.sender.full_name} url={m.sender.avatar_url} size="md" />
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-panel-2 text-sm">🤖</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-xs text-muted">
                          <ProjectDot color={colorOf(m.project_id)} />
                          <span className="truncate">{projectById[m.project_id]?.name}</span>
                          {isNew && <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-accent" />}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-sm text-fg">
                          <span className="font-semibold">{m.sender?.full_name ?? t('chat.bot')}: </span>
                          {m.content}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{formatDate(m.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
