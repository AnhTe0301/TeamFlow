'use client';
// [Thành viên 2] Cửa sổ "Tạo công việc" (SPEC 2.6 mục 3):
//  tiêu đề, mô tả, người làm, ngày hạn (chọn lịch, gửi 'YYYY-MM-DD'),
//  người duyệt (chỉ hiện khi người làm là trưởng nhóm; mặc định "Cả nhóm" = null).
// Quyền tạo (SPEC 2.5): leader/reviewer giao cho bất kỳ ai; member chỉ ghi hộ việc cho trưởng nhóm.
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { todayVN } from '@/lib/time';
import { createTask } from '@/services/taskService';
import Modal from './Modal';

function errorMessage(t, err) {
  const code = typeof err === 'string' ? err : err?.code || err?.message || '';
  if (code === 'not_implemented') return t('detail.not_ready');
  const key = 'errors.' + code;
  const text = t(key);
  return text === key ? t('detail.err_generic') : text;
}

export default function CreateTaskModal({ open, project, myId, myRole, initialTitle = '', onClose, onCreated }) {
  if (!open) return null;
  // Tách phần thân ra để mỗi lần mở là một form mới, điền sẵn initialTitle
  return (
    <Modal open onClose={onClose} size="md" title={<CreateTitle />}>
      <CreateTaskForm project={project} myId={myId} myRole={myRole} initialTitle={initialTitle} onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}

function CreateTitle() {
  const { t } = useT();
  return <h2 className="text-lg font-semibold text-slate-900">{t('action.create_task')}</h2>;
}

function CreateTaskForm({ project, myId, myRole, initialTitle, onClose, onCreated }) {
  const { t } = useT();
  const isMember = myRole === 'member';
  const today = todayVN();

  // member chỉ được giao cho trưởng nhóm (SPEC 2.5)
  const assignable = isMember ? project.members.filter((m) => m.user_id === project.owner_id) : project.members;

  const [title, setTitle] = useState(initialTitle.slice(0, 200));
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState(isMember ? project.owner_id : '');
  const [deadline, setDeadline] = useState('');
  const [reviewerId, setReviewerId] = useState(''); // '' = Cả nhóm (null)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isLeaderTask = assigneeId === project.owner_id;
  // Người duyệt chính của việc trưởng nhóm: bất kỳ ai trừ trưởng nhóm
  const reviewerOptions = project.members.filter((m) => m.user_id !== project.owner_id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) return setError(t('create.err_title'));
    if (!assigneeId) return setError(t('create.err_assignee'));
    if (!deadline) return setError(t('create.err_deadline'));
    if (deadline < today) return setError(t('errors.date_past'));

    setBusy(true);
    try {
      const task = await createTask({
        project_id: project.id,
        title: title.trim(),
        description: description.trim() || null,
        assignee_id: assigneeId,
        reviewer_id: isLeaderTask && reviewerId ? reviewerId : null, // việc của member: server tự đặt reviewer
        deadline,
      });
      onCreated?.(task);
      onClose();
    } catch (err) {
      setError(errorMessage(t, err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label={t('create.title_label')} htmlFor="ct_title">
        <input id="ct_title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('create.title_placeholder')} autoFocus />
      </Field>

      <Field label={t('create.description_label')} htmlFor="ct_desc">
        <textarea
          id="ct_desc"
          rows={3}
          className={inputClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('create.description_placeholder')}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('workspace.assignee')} htmlFor="ct_assignee" hint={isMember ? t('create.member_hint') : ''}>
          <select id="ct_assignee" className={inputClass} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={isMember}>
            {!isMember && <option value="">{t('create.choose_assignee')}</option>}
            {assignable.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name} ({t('role.' + m.role)}){m.user_id === myId ? ` ${t('create.me')}` : ''}
              </option>
            ))}
          </select>
        </Field>

        <Field label={t('workspace.deadline')} htmlFor="ct_deadline">
          <input id="ct_deadline" type="date" min={today} className={inputClass} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </Field>
      </div>

      {isLeaderTask && (
        <Field label={t('task.reviewer')} htmlFor="ct_reviewer" hint={t('create.reviewer_hint')}>
          <select id="ct_reviewer" className={inputClass} value={reviewerId} onChange={(e) => setReviewerId(e.target.value)}>
            <option value="">{t('reviewer.whole_team')}</option>
            {reviewerOptions.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name} ({t('role.' + m.role)})
              </option>
            ))}
          </select>
        </Field>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          {t('detail.cancel')}
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? t('detail.processing') : t('action.create_task')}
        </button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500';