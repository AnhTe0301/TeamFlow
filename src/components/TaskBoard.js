'use client';
// [Thành viên 2] Bảng công việc: lọc theo trạng thái (kèm số lượng) + danh sách TaskCard.
// Danh sách nhận từ taskService đã sắp xếp theo deadline tăng dần (SPEC 6), giữ nguyên thứ tự đó.
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import TaskCard from './TaskCard';

const STATUSES = ['todo', 'in_progress', 'in_review', 'needs_changes', 'done'];

export default function TaskBoard({ tasks = [], onOpenTask, actions = null }) {
  const { t } = useT();
  const [filter, setFilter] = useState('all');

  const countOf = (s) => tasks.filter((task) => task.status === s).length;
  const shown = filter === 'all' ? tasks : tasks.filter((task) => task.status === filter);

  const chip = (value, label, count) => {
    const active = filter === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setFilter(value)}
        aria-pressed={active}
        className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
          active ? 'border-indigo-600 bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:border-slate-300'
        }`}
      >
        {label}
        <span className={`rounded-full px-1.5 ${active ? 'bg-white/20' : 'bg-slate-100'}`}>{count}</span>
      </button>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">{t('workspace.tasks')}</h2>
        {actions}
      </div>

      {/* Trên điện thoại các nút lọc cuộn ngang */}
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible">
        {chip('all', t('board.all'), tasks.length)}
        {STATUSES.map((s) => chip(s, t('status.' + s), countOf(s)))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-white p-6 text-center text-sm text-slate-500">{t('board.empty')}</p>
      ) : (
        <div className="space-y-2">
          {shown.map((task) => (
            <TaskCard key={task.id} task={task} onClick={onOpenTask} />
          ))}
        </div>
      )}
    </section>
  );
}