'use client';
// [Thành viên 2] Thẻ công việc: tiêu đề, trạng thái, người làm, người duyệt, hạn chót,
// nhãn "Sắp đến hạn" / "Quá hạn" (SPEC 2.3). Truyền onClick để bấm mở chi tiết (Bước 4).
import { useT } from '@/lib/i18n';
import Avatar from './Avatar';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Màu nhãn trạng thái (SPEC 2.1)
export const STATUS_STYLES = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-sky-100 text-sky-700',
  in_review: 'bg-violet-100 text-violet-700',
  needs_changes: 'bg-orange-100 text-orange-700',
  done: 'bg-emerald-100 text-emerald-700',
};

/**
 * Nhãn cảnh báo hạn chót theo SPEC 2.3:
 *  - Quá hạn (đỏ):  chưa gửi duyệt mà đã qua deadline, HOẶC submitted_at > deadline.
 *  - Sắp đến hạn (vàng): chưa gửi duyệt (submitted_at == null) và còn dưới 24 giờ.
 * Trả về { type: 'overdue' | 'due_soon', amount } hoặc null.
 *  - amount của overdue = số ngày trễ (tối thiểu 1), due_soon = số giờ còn lại (tối thiểu 1).
 */
export function deadlineTag(task, now = Date.now()) {
  const deadline = new Date(task.deadline).getTime();
  if (task.submitted_at) {
    const submitted = new Date(task.submitted_at).getTime();
    if (submitted > deadline) return { type: 'overdue', amount: Math.max(1, Math.ceil((submitted - deadline) / DAY)) };
    return null; // đã gửi duyệt đúng hạn
  }
  const left = deadline - now;
  if (left < 0) return { type: 'overdue', amount: Math.max(1, Math.ceil(-left / DAY)) };
  if (left < DAY) return { type: 'due_soon', amount: Math.max(1, Math.ceil(left / HOUR)) };
  return null;
}

export default function TaskCard({ task, onClick }) {
  const { t, formatDate } = useT();
  const tag = deadlineTag(task);

  // Viền trái báo màu cảnh báo cho dễ nhìn khi lướt danh sách
  const accent =
    tag?.type === 'overdue' ? 'border-l-red-500' : tag?.type === 'due_soon' ? 'border-l-amber-400' : 'border-l-transparent';

  // reviewer null = việc của trưởng nhóm, ai khác cũng duyệt được → "Cả nhóm" (SPEC 2.4)
  const reviewerName = task.reviewer?.full_name ?? t('reviewer.whole_team');

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium text-slate-900">{task.title}</p>
        <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[task.status] ?? ''}`}>
          {t('status.' + task.status)}
        </span>
      </div>

      {task.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{task.description}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
        <span className="flex items-center gap-1.5" title={t('workspace.assignee')}>
          <Avatar name={task.assignee.full_name} url={task.assignee.avatar_url} size="sm" />
          {task.assignee.full_name}
        </span>
        <span title={t('task.reviewer')}>
          {t('task.reviewer')}: <span className="font-medium text-slate-700">{reviewerName}</span>
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500">
          {t('workspace.deadline')}: <span className="font-medium text-slate-700">{formatDate(task.deadline)}</span>
        </span>
        {tag && (
          <span
            className={`rounded-full px-2 py-0.5 font-semibold ${
              tag.type === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {t('deadline.' + tag.type)} ·{' '}
            {tag.type === 'overdue' ? t('task.days_late', { n: tag.amount }) : t('task.hours_left', { n: tag.amount })}
          </span>
        )}
        {task.updates?.length > 0 && (
          <span className="ml-auto text-slate-400">{t('task.updates_count', { n: task.updates.length })}</span>
        )}
      </div>
    </>
  );

  const base = `block w-full rounded-xl border border-l-4 ${accent} bg-white p-4 text-left shadow-sm`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => onClick(task)}
        className={`${base} transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300`}
      >
        {content}
      </button>
    );
  }
  return <div className={base}>{content}</div>;
}