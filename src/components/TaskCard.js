'use client';
// [Thành viên 2] Các mảnh giao diện của công việc, dùng chung cho Trang chủ, bảng công việc, chat, chi tiết:
//  - deadlineTag(): nhãn "Sắp đến hạn" / "Quá hạn" theo SPEC 2.3
//  - StatusIcon, StatusPill: biểu tượng + nhãn trạng thái (SPEC 2.1)
//  - TaskCard (mặc định): một dòng công việc kiểu bản mẫu — biểu tượng, tiêu đề, dòng phụ, nhãn, hạn chót.
import { useT } from '@/lib/i18n';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const VN = 'Asia/Ho_Chi_Minh';

// Nhãn trạng thái: viền + nền nhạt + chữ, đọc rõ ở cả nền sáng và tối
export const STATUS_STYLES = {
  todo: 'border-line bg-panel-2 text-muted',
  in_progress: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  in_review: 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  needs_changes: 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  done: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

// Nhãn phụ (Việc của bạn, Chờ bạn duyệt...)
export const TAG_STYLES = {
  neutral: 'border-line text-fg-2',
  accent: 'border-accent/50 text-accent',
  danger: 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
};

/**
 * Nhãn cảnh báo hạn chót theo SPEC 2.3:
 *  - Quá hạn (đỏ): chưa gửi duyệt mà đã qua deadline, HOẶC submitted_at > deadline.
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

// '02/12' (vi) hoặc 'Dec 2' (en), theo giờ VN
export function shortDate(iso, lang) {
  const d = new Date(iso);
  if (lang === 'en') return new Intl.DateTimeFormat('en-US', { timeZone: VN, month: 'short', day: 'numeric' }).format(d);
  return new Intl.DateTimeFormat('en-GB', { timeZone: VN, day: '2-digit', month: '2-digit' }).format(d);
}

export function StatusIcon({ status, className = 'h-4 w-4' }) {
  const common = { viewBox: '0 0 16 16', className: `${className} shrink-0`, 'aria-hidden': true };
  switch (status) {
    case 'in_progress':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="#f0a429" strokeWidth="1.5" />
          <path d="M8 3.5a4.5 4.5 0 0 1 0 9z" fill="#f0a429" />
        </svg>
      );
    case 'in_review':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="#4f8dfd" strokeWidth="1.75" strokeDasharray="2 2.1" />
          <circle cx="8" cy="8" r="2" fill="#4f8dfd" />
        </svg>
      );
    case 'needs_changes':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="#f0883e" strokeWidth="1.5" />
          <path d="M8 4.75v4" stroke="#f0883e" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11.25" r="0.95" fill="#f0883e" />
        </svg>
      );
    case 'done':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="7" fill="#3fb950" />
          <path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted" />
        </svg>
      );
  }
}

export function StatusPill({ status }) {
  const { t } = useT();
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? ''}`}>
      {t('status.' + status)}
    </span>
  );
}

export function Tag({ tone = 'neutral', children }) {
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${TAG_STYLES[tone]}`}>
      {children}
    </span>
  );
}

export function ProjectDot({ color, className = '' }) {
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[3px] ${className}`} style={{ background: color }} />;
}

/**
 * Một dòng công việc.
 * @param subtitle  nội dung dòng phụ (VD: chấm màu + tên nhóm · "Bạn làm"). Bỏ trống → người làm · người duyệt.
 * @param tags      [{ label, tone }] nhãn bên phải
 */
export default function TaskCard({ task, onClick, subtitle = null, tags = [] }) {
  const { t, lang } = useT();
  const dl = deadlineTag(task);
  const dueClass =
    dl?.type === 'overdue' ? 'text-red-600 dark:text-red-400' : dl?.type === 'due_soon' ? 'text-amber-600 dark:text-amber-300' : 'text-muted';

  const allTags = [...tags];
  if (dl) {
    allTags.push({
      label: `${t('deadline.' + dl.type)} · ${dl.type === 'overdue' ? t('task.days_late', { n: dl.amount }) : t('task.hours_left', { n: dl.amount })}`,
      tone: dl.type === 'overdue' ? 'danger' : 'warning',
    });
  }

  const right = (
    <>
      {allTags.map((tg, i) => (
        <Tag key={i} tone={tg.tone}>
          {tg.label}
        </Tag>
      ))}
      <StatusPill status={task.status} />
    </>
  );

  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      {...(onClick ? { type: 'button', onClick: () => onClick(task) } : {})}
      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left ${onClick ? 'transition-colors hover:bg-hover focus:outline-none focus-visible:bg-hover' : ''}`}
    >
      <span className="mt-0.5">
        <StatusIcon status={task.status} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{task.title}</span>
        <span className="mt-1 flex min-w-0 items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[13px] text-muted [&>*]:shrink-0 [&>.truncate]:shrink">
          {subtitle ?? (
            <>
              <span>{task.assignee.full_name}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                {t('task.reviewer')}: {task.reviewer?.full_name ?? t('reviewer.whole_team')}
              </span>
            </>
          )}
        </span>
        {/* Màn hình hẹp: nhãn xuống dòng dưới */}
        <span className="mt-2 flex flex-wrap items-center gap-1.5 lg:hidden">
          {right}
          <span className={`text-xs ${dueClass}`}>
            {t('home.due')} {shortDate(task.deadline, lang)}
          </span>
        </span>
      </span>
      <span className="hidden shrink-0 items-center gap-2 lg:flex">
        {right}
        <span className={`w-20 text-right text-[13px] ${dueClass}`}>
          {t('home.due')} {shortDate(task.deadline, lang)}
        </span>
      </span>
    </Comp>
  );
}
