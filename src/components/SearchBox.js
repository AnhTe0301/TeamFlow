'use client';
// [Thành viên 2] Ô tìm kiếm trên thanh trên cùng: tìm Công việc, Tài liệu (file/link đính kèm), Thành viên
// trong mọi nhóm của tôi. Không phân biệt hoa thường và dấu. Phím tắt Ctrl + K.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAppData } from './AppData';
import { normalizeText } from './MentionPopup';
import { StatusIcon, ProjectDot } from './TaskCard';
import { fileNameFromPath } from './TaskTimeline';
import Avatar from './Avatar';
import { IconSearch, IconFile } from './Icons';

const LIMIT = 5;

export default function SearchBox({ className = '' }) {
  const { t } = useT();
  const router = useRouter();
  const { projects, projectById, tasks, messages, colorOf } = useAppData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const boxRef = useRef(null);

  // Ctrl + K để tìm nhanh; bấm ra ngoài để đóng
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const results = useMemo(() => {
    const query = normalizeText(q.trim());
    if (!query) return null;
    const has = (s) => normalizeText(s ?? '').includes(query);

    const taskHits = tasks.filter((x) => has(x.title) || has(x.description)).slice(0, LIMIT);

    const memberMap = new Map();
    for (const p of projects) for (const m of p.members) if (has(m.full_name) && !memberMap.has(m.user_id)) memberMap.set(m.user_id, { ...m, project_id: p.id });
    const memberHits = [...memberMap.values()].slice(0, LIMIT);

    // Tài liệu: file/link trong lịch sử công việc + file gửi trong chat
    const docs = [];
    for (const x of tasks)
      for (const u of x.updates ?? [])
        if (u.attachment_url) docs.push({ key: u.id, name: /^https?:/i.test(u.attachment_url) ? u.attachment_url : fileNameFromPath(u.attachment_url), project_id: x.project_id, task_id: x.id });
    for (const m of messages)
      if (m.attachment_url) docs.push({ key: m.id, name: fileNameFromPath(m.attachment_url), project_id: m.project_id, task_id: null });
    const docHits = docs.filter((d) => has(d.name)).slice(0, LIMIT);

    return { taskHits, memberHits, docHits, total: taskHits.length + memberHits.length + docHits.length };
  }, [q, tasks, projects, messages]);

  const go = (projectId, taskId) => {
    setOpen(false);
    setQ('');
    router.push(`/project/${projectId}${taskId ? `?task=${taskId}` : ''}`);
  };

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <label className="flex h-9 items-center gap-2 rounded-lg border bg-panel px-3 text-sm text-muted transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
        <IconSearch className="h-4 w-4 shrink-0" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && (setOpen(false), e.currentTarget.blur())}
          placeholder={t('shell.search_placeholder')}
          className="min-w-0 flex-1 bg-transparent text-fg outline-none"
        />
        <kbd className="hidden rounded border px-1.5 text-[10px] text-muted xl:inline">Ctrl K</kbd>
      </label>

      {open && results && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border bg-panel p-1.5 shadow-2xl">
          {results.total === 0 && <p className="px-3 py-4 text-center text-sm text-muted">{t('shell.search_empty')}</p>}

          {results.taskHits.length > 0 && <GroupTitle>{t('shell.search_tasks')}</GroupTitle>}
          {results.taskHits.map((x) => (
            <ResultButton key={x.id} onClick={() => go(x.project_id, x.id)}>
              <StatusIcon status={x.status} />
              <span className="min-w-0 flex-1 truncate text-fg">{x.title}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
                <ProjectDot color={colorOf(x.project_id)} />
                <span className="max-w-32 truncate">{projectById[x.project_id]?.name}</span>
              </span>
            </ResultButton>
          ))}

          {results.docHits.length > 0 && <GroupTitle>{t('shell.search_docs')}</GroupTitle>}
          {results.docHits.map((d) => (
            <ResultButton key={d.key} onClick={() => go(d.project_id, d.task_id)}>
              <IconFile className="h-4 w-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1 truncate text-fg">{d.name}</span>
              <span className="max-w-32 shrink-0 truncate text-xs text-muted">{projectById[d.project_id]?.name}</span>
            </ResultButton>
          ))}

          {results.memberHits.length > 0 && <GroupTitle>{t('shell.search_members')}</GroupTitle>}
          {results.memberHits.map((m) => (
            <ResultButton key={m.user_id} onClick={() => go(m.project_id)}>
              <Avatar name={m.full_name} url={m.avatar_url} size="sm" />
              <span className="min-w-0 flex-1 truncate text-fg">{m.full_name}</span>
              <span className="shrink-0 text-xs text-muted">{t('role.' + m.role)}</span>
            </ResultButton>
          ))}
        </div>
      )}
    </div>
  );
}

function GroupTitle({ children }) {
  return <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{children}</p>;
}

function ResultButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-hover">
      {children}
    </button>
  );
}
