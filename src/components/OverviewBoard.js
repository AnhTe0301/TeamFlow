'use client';
// [Tech Lead] Tab "Tổng quan" (SPEC 8.2, v3.3): bảng 3 cột kiểu GitHub Projects, chỉ đọc, không kéo thả.
//  Chưa làm = todo · Đang làm = in_progress, in_review, needs_changes (thẻ có nhãn trạng thái) · Hoàn thành = done.
//  Giữ thứ tự hạn chót như danh sách. Bấm thẻ → onOpenTask(task), mở cùng Modal chi tiết với tab Công việc.
import { useT } from '@/lib/i18n';
import Avatar from './Avatar';
import { StatusIcon, StatusPill, Tag, deadlineTag, shortDate } from './TaskCard';

const COLUMNS = [
  { key: 'todo', statuses: ['todo'] },
  { key: 'in_progress', statuses: ['in_progress', 'in_review', 'needs_changes'] },
  { key: 'done', statuses: ['done'] },
];

export default function OverviewBoard({ tasks = [], onOpenTask }) {
  const { t } = useT();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const items = tasks.filter((x) => col.statuses.includes(x.status));
        return (
          <section key={col.key} className="flex min-h-48 flex-col rounded-xl border bg-panel-2">
            <h2 className="flex items-center gap-2 border-b px-3 py-2.5 text-sm font-semibold text-fg">
              <StatusIcon status={col.key} />
              {t('status.' + col.key)}
              <span className="rounded-full border px-1.5 text-xs font-normal text-muted">{items.length}</span>
            </h2>
            <div className="flex flex-1 flex-col gap-2 p-2">
              {items.length === 0 ? (
                <p className="p-4 text-center text-sm text-muted">{t('board.empty')}</p>
              ) : (
                items.map((task) => <Card key={task.id} task={task} showStatus={col.key === 'in_progress'} onClick={onOpenTask} />)
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Card({ task, showStatus, onClick }) {
  const { t, lang } = useT();
  const dl = task.status === 'done' ? null : deadlineTag(task);
  return (
    <button
      type="button"
      onClick={() => onClick?.(task)}
      className="w-full space-y-2 rounded-lg border bg-panel p-3 text-left transition-colors hover:border-accent focus:outline-none focus-visible:border-accent"
    >
      <span className="block font-medium text-fg">{task.title}</span>
      {(showStatus || dl) && (
        <span className="flex flex-wrap gap-1.5">
          {showStatus && <StatusPill status={task.status} />}
          {dl && <Tag tone={dl.type === 'overdue' ? 'danger' : 'warning'}>{t('deadline.' + dl.type)}</Tag>}
        </span>
      )}
      <span className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="flex min-w-0 items-center gap-1.5">
          <Avatar name={task.assignee?.full_name} url={task.assignee?.avatar_url} size="xs" />
          <span className="truncate">{task.assignee?.full_name}</span>
        </span>
        <span className="shrink-0">
          {t('home.due')} {shortDate(task.deadline, lang)}
        </span>
      </span>
    </button>
  );
}
