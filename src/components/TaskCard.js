'use client';
// [Thành viên 2] Thẻ công việc (bản tạm). Cần làm thêm: bấm mở modal chi tiết + TaskTimeline.
import { useT } from '@/lib/i18n';

const HOUR = 60 * 60 * 1000;

// Nhãn cảnh báo theo SPEC 2.3
function deadlineTag(task) {
  const left = new Date(task.deadline) - Date.now();
  const late = task.submitted_at ? new Date(task.submitted_at) > new Date(task.deadline) : left < 0;
  if (late) return 'overdue';
  if (!task.submitted_at && left < 24 * HOUR) return 'due_soon';
  return null;
}

export default function TaskCard({ task }) {
  const { t, formatDate } = useT();
  const tag = deadlineTag(task);
  return (
    <div className="rounded border bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{task.title}</p>
        <span className="whitespace-nowrap rounded bg-slate-100 px-2 py-0.5 text-xs">{t('status.' + task.status)}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {t('workspace.assignee')}: {task.assignee.full_name} · {t('workspace.deadline')}: {formatDate(task.deadline)}
      </p>
      {tag && (
        <span className={`mt-2 inline-block rounded px-2 py-0.5 text-xs ${tag === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'}`}>
          {t('deadline.' + tag)}
        </span>
      )}
    </div>
  );
}
