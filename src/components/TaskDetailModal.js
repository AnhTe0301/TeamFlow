'use client';
// [Thành viên 2] Cửa sổ Chi tiết công việc (SPEC 8.2):
//  - Thông tin: người làm, người duyệt ("Cả nhóm"), hạn chót + nhãn, mốc gửi duyệt, mô tả.
//  - Nút hành động hiện/ẩn theo bảng 2.2 (trạng thái) và quyền 2.4 (ai được duyệt) — xem getTaskActions().
//  - Form Cập nhật tiến độ (nội dung + link hoặc file), Yêu cầu sửa (lý do + Giữ / Đặt lại mốc gửi), Đổi hạn chót.
//  - Dòng thời gian công việc.
// Server vẫn kiểm tra lại mọi quyền; UI chỉ ẩn nút để người dùng không bấm nhầm.
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { todayVN } from '@/lib/time';
import { uploadFile } from '@/lib/storage';
import { taskAction, getTask } from '@/services/taskService';
import Modal from './Modal';
import Avatar from './Avatar';
import TaskTimeline, { formatDay } from './TaskTimeline';
import { StatusPill, deadlineTag } from './TaskCard';

const MAX_FILE = 10 * 1024 * 1024; // 10MB (SPEC 5.2)
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.zip';

/**
 * Những hành động người đang xem được làm với công việc này (SPEC 2.2 + 2.4 + 2.5).
 * @param task     công việc (shape SPEC 6)
 * @param project  nhóm (có owner_id, members)
 * @param myId     id người đang xem
 * @param myRole   'leader' | 'reviewer' | 'member'
 */
export function getTaskActions(task, project, myId, myRole, now = Date.now()) {
  const isAssignee = myId === task.assignee_id;
  const isLeaderTask = task.assignee_id === project.owner_id;
  const canReview = Boolean(myId) && !isAssignee && (isLeaderTask || ['leader', 'reviewer'].includes(myRole));
  const updates = task.updates ?? [];
  const hasUpdate = updates.some((u) => u.action_type === 'update');
  const everSubmitted = updates.some((u) => u.action_type === 'submit');
  const s = task.status;

  return {
    isAssignee,
    isLeaderTask,
    start: isAssignee && s === 'todo',
    update: isAssignee && ['todo', 'in_progress', 'needs_changes'].includes(s),
    // Gửi duyệt cần ≥1 cập nhật: hiện nút nhưng khóa lại kèm lời nhắc nếu chưa có
    submit: isAssignee && ['in_progress', 'needs_changes'].includes(s),
    submitBlocked: !hasUpdate,
    review: canReview && s === 'in_review',
    editDeadline:
      myRole === 'leader' && ['todo', 'in_progress'].includes(s) && !everSubmitted && now <= new Date(task.deadline).getTime(),
  };
}

// Lỗi từ service → câu hiển thị
function errorMessage(t, err) {
  const code = typeof err === 'string' ? err : err?.code || err?.message || '';
  if (code === 'not_implemented') return t('detail.not_ready');
  const key = 'errors.' + code;
  const text = t(key);
  return text === key ? t('detail.err_generic') : text;
}

export default function TaskDetailModal({ task, project, myId, myRole, onClose, onTaskChange }) {
  const { t, lang, formatDate } = useT();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [panel, setPanel] = useState(''); // '' | 'update' | 'request_changes' | 'edit_deadline'

  // Đổi sang công việc khác thì đóng form đang mở
  useEffect(() => {
    setPanel('');
    setError('');
  }, [task?.id]);

  if (!task) return null;

  const can = getTaskActions(task, project, myId, myRole);
  const tag = deadlineTag(task);

  // Gọi API đổi trạng thái; thành công thì báo lên WorkspaceView để cập nhật danh sách
  const run = async (action, extra = {}) => {
    setBusy(action);
    setError('');
    try {
      const result = await taskAction({ task_id: task.id, action, ...extra });
      // API có thể chỉ trả cột bảng tasks → đọc lại để có đủ assignee/reviewer/updates
      const full = result?.updates && result?.assignee ? result : await getTask(task.id);
      onTaskChange(full ?? { ...task, ...result });
      setPanel('');
      return true;
    } catch (err) {
      setError(errorMessage(t, err));
      return false;
    } finally {
      setBusy('');
    }
  };

  const header = (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill status={task.status} />
        {tag && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tag.type === 'overdue' ? 'bg-red-500/15 text-red-700 dark:text-red-300' : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'}`}>
            {t('deadline.' + tag.type)}
          </span>
        )}
      </div>
      <h2 className="mt-1.5 text-lg font-semibold text-fg">{task.title}</h2>
    </div>
  );

  return (
    <Modal open onClose={onClose} title={header}>
      <div className="space-y-5">
        {/* ---- Thông tin ---- */}
        <dl className="grid grid-cols-1 gap-3 rounded-xl bg-panel-2 p-4 text-sm sm:grid-cols-2">
          <Info label={t('workspace.assignee')}>
            <span className="flex items-center gap-2">
              <Avatar name={task.assignee.full_name} url={task.assignee.avatar_url} size="sm" />
              {task.assignee.full_name}
            </span>
          </Info>
          <Info label={t('task.reviewer')}>
            {task.reviewer ? (
              <span className="flex items-center gap-2">
                <Avatar name={task.reviewer.full_name} url={task.reviewer.avatar_url} size="sm" />
                {task.reviewer.full_name}
              </span>
            ) : (
              t('reviewer.whole_team')
            )}
          </Info>
          <Info label={t('workspace.deadline')}>{formatDate(task.deadline)}</Info>
          <Info label={t('detail.submitted_at')}>{task.submitted_at ? formatDate(task.submitted_at) : '—'}</Info>
        </dl>

        <div>
          <h3 className="mb-1 text-sm font-semibold text-fg-2">{t('detail.description')}</h3>
          <p className="whitespace-pre-wrap text-sm text-fg-2">{task.description || t('detail.no_description')}</p>
        </div>

        {/* ---- Lời nhắc theo tình huống ---- */}
        {can.isLeaderTask && task.status === 'in_review' && <Hint>{t('detail.leader_task_hint')}</Hint>}
        {can.isAssignee && task.status === 'in_review' && <Hint>{t('detail.waiting_review')}</Hint>}

        {/* ---- Nút hành động ---- */}
        {(can.start || can.update || can.submit || can.review || can.editDeadline) && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {can.start && (
                <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => run('start')}>
                  {busy === 'start' ? t('detail.processing') : t('action.start')}
                </button>
              )}
              {can.update && (
                <button type="button" className={panel === 'update' ? btnActive : btnSecondary} onClick={() => setPanel(panel === 'update' ? '' : 'update')}>
                  {t('action.update')}
                </button>
              )}
              {can.submit && (
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={!!busy || can.submitBlocked}
                  title={can.submitBlocked ? t('detail.need_update_first') : undefined}
                  onClick={() => run('submit', { content: '' })}
                >
                  {busy === 'submit' ? t('detail.processing') : t('action.submit')}
                </button>
              )}
              {can.review && (
                <>
                  <button type="button" className={btnSuccess} disabled={!!busy} onClick={() => run('approve', { content: '' })}>
                    {busy === 'approve' ? t('detail.processing') : t('detail.btn_approve')}
                  </button>
                  <button
                    type="button"
                    className={panel === 'request_changes' ? btnActive : btnWarning}
                    onClick={() => setPanel(panel === 'request_changes' ? '' : 'request_changes')}
                  >
                    {t('detail.btn_request_changes')}
                  </button>
                </>
              )}
              {can.editDeadline && (
                <button
                  type="button"
                  className={panel === 'edit_deadline' ? btnActive : btnSecondary}
                  onClick={() => setPanel(panel === 'edit_deadline' ? '' : 'edit_deadline')}
                >
                  {t('detail.change_deadline')}
                </button>
              )}
            </div>

            {can.submit && can.submitBlocked && <p className="text-xs text-amber-700 dark:text-amber-300">{t('detail.need_update_first')}</p>}

            {panel === 'update' && (
              <UpdateForm projectId={project.id} busy={busy === 'update'} onCancel={() => setPanel('')} onSubmit={(body) => run('update', body)} />
            )}
            {panel === 'request_changes' && (
              <RequestChangesForm busy={busy === 'request_changes'} onCancel={() => setPanel('')} onSubmit={(body) => run('request_changes', body)} />
            )}
            {panel === 'edit_deadline' && (
              <EditDeadlineForm
                current={task.deadline}
                lang={lang}
                busy={busy === 'edit_deadline'}
                onCancel={() => setPanel('')}
                onSubmit={(deadline) => run('edit_deadline', { deadline })}
              />
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {/* ---- Dòng thời gian ---- */}
        <div>
          <h3 className="mb-3 text-sm font-semibold text-fg-2">{t('timeline')}</h3>
          <TaskTimeline updates={task.updates ?? []} />
        </div>
      </div>
    </Modal>
  );
}

// ---------------- Các form nhỏ ----------------

function UpdateForm({ projectId, busy, onCancel, onSubmit }) {
  const { t } = useT();
  const [content, setContent] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!content.trim()) return setError(t('detail.err_content'));
    if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())) return setError(t('detail.err_link'));
    if (file && file.size > MAX_FILE) return setError(t('detail.err_file_size'));

    let attachment_url = link.trim() || null;
    if (file) {
      setUploading(true);
      try {
        attachment_url = await uploadFile(projectId, file); // trả về đường dẫn Storage (SPEC 5.2)
      } catch {
        setUploading(false);
        return setError(t('detail.upload_error'));
      }
      setUploading(false);
    }
    await onSubmit({ content: content.trim(), attachment_url });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border p-4" noValidate>
      <textarea
        rows={3}
        className={inputClass}
        placeholder={t('detail.update_placeholder')}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <input className={inputClass} placeholder={t('detail.link_placeholder')} value={link} onChange={(e) => setLink(e.target.value)} disabled={!!file} />
      <div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-accent hover:underline">
          📎 {t('detail.attach_file')}
          <input
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setLink('');
            }}
          />
        </label>
        {file ? (
          <span className="ml-2 text-sm text-fg-2">
            {file.name}{' '}
            <button type="button" className="text-muted hover:text-red-600 dark:text-red-400" onClick={() => setFile(null)} aria-label={t('detail.cancel')}>
              ✕
            </button>
          </span>
        ) : (
          <span className="ml-2 text-xs text-muted">{t('detail.file_hint')}</span>
        )}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <FormButtons busy={busy || uploading} onCancel={onCancel} />
    </form>
  );
}

function RequestChangesForm({ busy, onCancel, onSubmit }) {
  const { t } = useT();
  const [reason, setReason] = useState('');
  const [reset, setReset] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) return setError(t('detail.err_content'));
    onSubmit({ content: reason.trim(), reset_submit: reset });
  };

  const option = (value, label, hint) => (
    <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${reset === value ? 'border-accent bg-accent-soft' : 'hover:bg-hover'}`}>
      <input type="radio" name="reset_submit" className="mt-1" checked={reset === value} onChange={() => setReset(value)} />
      <span>
        <span className="block text-sm font-medium text-fg">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border p-4" noValidate>
      <textarea
        rows={3}
        className={inputClass}
        placeholder={t('detail.reason_placeholder')}
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setError('');
        }}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {option(false, t('review.keep_submit'), t('detail.keep_hint'))}
        {option(true, t('review.reset_submit'), t('detail.reset_hint'))}
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <FormButtons busy={busy} onCancel={onCancel} />
    </form>
  );
}

function EditDeadlineForm({ current, lang, busy, onCancel, onSubmit }) {
  const { t } = useT();
  const today = todayVN();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  // Ngày hạn hiện tại theo giờ VN, dạng YYYY-MM-DD (để so sánh)
  const currentDay = new Date(new Date(current).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!value) return setError(t('errors.invalid_input'));
    if (value < today) return setError(t('errors.date_past'));
    onSubmit(value);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border p-4" noValidate>
      <p className="text-xs text-muted">
        {t('workspace.deadline')}: <span className="font-medium">{formatDay(currentDay, lang)}</span> · {t('detail.edit_deadline_hint')}
      </p>
      <label className="block text-sm font-medium text-fg-2">
        {t('detail.new_deadline')}
        <input type="date" min={today} className={inputClass + ' mt-1'} value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <FormButtons busy={busy} onCancel={onCancel} />
    </form>
  );
}

// ---------------- Thành phần nhỏ ----------------

function FormButtons({ busy, onCancel }) {
  const { t } = useT();
  return (
    <div className="flex justify-end gap-2">
      <button type="button" className={btnSecondary} onClick={onCancel} disabled={busy}>
        {t('detail.cancel')}
      </button>
      <button type="submit" className={btnPrimary} disabled={busy}>
        {busy ? t('detail.processing') : t('detail.send')}
      </button>
    </div>
  );
}

function Info({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-fg">{children}</dd>
    </div>
  );
}

function Hint({ children }) {
  return <p className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-800 dark:text-sky-200">{children}</p>;
}

const inputClass =
  'w-full rounded-lg border bg-panel-2 px-3 py-2 text-sm text-fg outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:opacity-60';
const btnBase = 'rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnPrimary = `${btnBase} bg-accent text-white hover:opacity-90`;
const btnSuccess = `${btnBase} bg-emerald-600 text-white hover:bg-emerald-500`;
const btnWarning = `${btnBase} border border-orange-500/40 text-orange-700 hover:bg-orange-500/10 dark:text-orange-300`;
const btnSecondary = `${btnBase} border text-fg-2 hover:bg-hover`;
const btnActive = `${btnBase} border border-accent bg-accent-soft text-accent`;