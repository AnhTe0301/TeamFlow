'use client';
// [Thành viên 2] Bảng công việc của một nhóm: lọc theo trạng thái (kèm số lượng) + danh sách dòng công việc.
// Danh sách nhận từ taskService đã sắp xếp theo deadline tăng dần (SPEC 6), giữ nguyên thứ tự đó.
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import TaskCard, { StatusIcon } from './TaskCard';

const STATUSES = ['todo', 'in_progress', 'in_review', 'needs_changes', 'done'];

export default function TaskBoard({ tasks = [], onOpenTask, actions = null, myId }) {
  const { t } = useT();
  const [filter, setFilter] = useState('all');

  const countOf = (s) => (s === 'mine' ? tasks.filter((x) => x.assignee_id === myId).length : tasks.filter((x) => x.status === s).length);
  const shown =
    filter === 'all' ? tasks : filter === 'mine' ? tasks.filter((x) => x.assignee_id === myId) : tasks.filter((x) => x.status === filter);

  const chip = (value, label, count, icon = null) => {
    const active = filter === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setFilter(value)}
        aria-pressed={active}
        className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          active ? 'border-accent bg-accent-soft text-fg' : 'bg-panel text-fg-2 hover:bg-hover'
        }`}
      >
        {icon}
        {label}
        <span className="text-muted">{count}</span>
      </button>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-fg">{t('workspace.tasks')}</h2>
        {actions}
      </div>

      <div className="flex flex-wrap gap-2">
        {chip('all', t('board.all'), tasks.length)}
        {myId && chip('mine', t('home.tag_mine'), countOf('mine'))}
        {STATUSES.map((s) => chip(s, t('status.' + s), countOf(s), <StatusIcon status={s} className="h-3.5 w-3.5" />))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-panel p-8 text-center text-sm text-muted">{t('board.empty')}</p>
      ) : (
        <div className="divide-y overflow-hidden rounded-xl border bg-panel">
          {shown.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onClick={onOpenTask}
              tags={task.assignee_id === myId ? [{ label: t('home.tag_mine'), tone: 'neutral' }] : []}
            />
          ))}
        </div>
      )}
    </section>
  );
}
