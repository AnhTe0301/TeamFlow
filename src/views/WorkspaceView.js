'use client';
// [Thành viên 2] Trang nhóm (cùng phong cách bản mẫu):
//  - Đầu trang: chấm màu + tên nhóm, mã mời (bấm để chép), vai trò của bạn, nút Tạo công việc.
//  - Tab "Tổng quan" (mặc định): bảng 3 cột Chưa làm / Đang làm / Hoàn thành (OverviewBoard).
//  - Tab "Công việc": bảng công việc (lọc trạng thái, nhãn hạn) + khung chat bên phải.
//  - Tab "Bảng điểm": điểm đóng góp từng thành viên (SPEC 2.8).
//  - Tab "Thành viên": danh sách + vai trò; trưởng nhóm đổi Người duyệt / Thành viên (PATCH /api/projects/role).
//    Cuối tab: "Xóa nhóm" (chỉ trưởng nhóm, phải gõ lại tên nhóm để xác nhận) — DELETE /api/projects.
//  - Mở thẳng một công việc bằng ?task=<id> (từ tìm kiếm, thông báo, Trang chủ).
import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { getTask } from '@/services/taskService';
import { changeRole, deleteProject } from '@/services/projectService';
import { useAppData } from '@/components/AppData';
import TaskBoard from '@/components/TaskBoard';
import OverviewBoard from '@/components/OverviewBoard';
import TaskDetailModal from '@/components/TaskDetailModal';
import CreateTaskModal from '@/components/CreateTaskModal';
import ChatPanel from '@/components/ChatPanel';
import Scoreboard from '@/components/Scoreboard';
import Avatar from '@/components/Avatar';
import Modal from '@/components/Modal';
import { ProjectDot } from '@/components/TaskCard';
import { errorText } from '@/components/errorText';
import { IconBoard, IconChart, IconList, IconPlus, IconUsers } from '@/components/Icons';
import { FIELD, FOCUS_RING } from '@/components/fieldStyles';

export default function WorkspaceView() {
  return (
    <Suspense fallback={null}>
      <Workspace />
    </Suspense>
  );
}

function Workspace() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useT();
  const { loading, projectById, tasks, myId, isDemo, demoUserId, setDemoUserId, roleIn, colorOf, upsertTask, reload } = useAppData();
  const [tab, setTab] = useState('overview');
  const [openTaskId, setOpenTaskId] = useState(null);
  const [createFor, setCreateFor] = useState(null); // null = đóng; { title } = đang mở
  const [copied, setCopied] = useState(false);

  const project = projectById[id];
  const projectTasks = tasks.filter((x) => x.project_id === id);
  const myRole = roleIn(id);

  // ?task=<id> → mở chi tiết công việc đó
  const taskParam = searchParams.get('task');
  useEffect(() => {
    if (!taskParam) return;
    setTab('tasks');
    setOpenTaskId(taskParam);
  }, [taskParam]);

  if (loading) return <p className="py-16 text-center text-sm text-muted">{t('dashboard.loading')}</p>;
  if (!project) return <p className="py-16 text-center text-sm text-muted">{t('errors.not_found')}</p>;

  const openTask = projectTasks.find((x) => x.id === openTaskId) ?? null;

  const closeTask = () => {
    setOpenTaskId(null);
    if (taskParam) router.replace(`/project/${id}`, { scroll: false });
  };

  // Mở chi tiết từ thẻ công việc trong chat; chưa có trong danh sách thì tải về
  const openTaskById = async (taskId) => {
    if (!projectTasks.some((x) => x.id === taskId)) {
      const full = await getTask(taskId);
      if (!full) return;
      upsertTask(full);
    }
    setOpenTaskId(taskId);
  };

  // Công việc mới: API có thể chỉ trả cột bảng tasks → đọc lại để có đủ assignee/updates
  const handleCreated = async (task) => {
    const full = task?.assignee ? task : await getTask(task?.id);
    upsertTask(full ?? task);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(project.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const tabs = [
    { key: 'overview', label: t('workspace.tab_overview'), icon: IconBoard },
    { key: 'tasks', label: t('workspace.tab_tasks'), icon: IconList },
    { key: 'scores', label: t('workspace.tab_scores'), icon: IconChart },
    { key: 'members', label: t('workspace.tab_members'), icon: IconUsers },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* ---- Đầu trang ---- */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-fg">
            <ProjectDot color={colorOf(id)} className="h-3.5 w-3.5" />
            <span className="truncate">{project.name}</span>
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="flex items-center gap-1.5">
              {t('dashboard.invite_code')}:
              <button
                type="button"
                onClick={copyCode}
                title={t('dashboard.copy')}
                className="rounded-md border border-dashed px-1.5 py-0.5 font-mono text-xs font-semibold text-fg hover:border-accent"
              >
                {project.invite_code}
              </button>
              {copied && <span className="text-xs text-emerald-600 dark:text-emerald-400">✓ {t('dashboard.copied')}</span>}
            </span>
            <span>·</span>
            <span>{t('role.' + myRole)}</span>
            <span>·</span>
            <span>{t('dashboard.members_count', { n: project.members.length })}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDemo && (
            <label className="flex items-center gap-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
              {t('detail.viewing_as')}
              <select className={`rounded border bg-panel px-1.5 py-0.5 text-xs text-fg ${FOCUS_RING}`} value={demoUserId} onChange={(e) => setDemoUserId(e.target.value)}>
                {project.members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.full_name} ({t('role.' + m.role)})
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => setCreateFor({ title: '' })}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <IconPlus className="h-4 w-4" />
            {t('action.create_task')}
          </button>
        </div>
      </div>

      {/* ---- Tab ---- */}
      <div className="flex gap-1 border-b">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
              tab === key ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'tasks' && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <TaskBoard tasks={projectTasks} myId={myId} onOpenTask={(task) => setOpenTaskId(task.id)} />
          <div className="xl:sticky xl:top-20 xl:self-start">
            <ChatPanel project={project} myId={myId} onOpenTask={openTaskById} onCreateTaskFrom={(message) => setCreateFor({ title: message.content })} />
          </div>
        </div>
      )}

      {tab === 'overview' && <OverviewBoard tasks={projectTasks} onOpenTask={(task) => setOpenTaskId(task.id)} />}

      {tab === 'scores' && <Scoreboard projectId={id} myId={myId} />}

      {tab === 'members' && (
        <div className="space-y-8">
          <MembersList project={project} myId={myId} myRole={myRole} onChanged={reload} />
          {myRole === 'leader' && !isDemo && (
            <DeleteProject
              project={project}
              onDeleted={() => {
                reload();
                router.push('/dashboard');
              }}
            />
          )}
        </div>
      )}

      {openTask && (
        <TaskDetailModal task={openTask} project={project} myId={myId} myRole={myRole} onClose={closeTask} onTaskChange={upsertTask} />
      )}

      <CreateTaskModal
        open={createFor !== null}
        project={project}
        myId={myId}
        myRole={myRole}
        initialTitle={createFor?.title ?? ''}
        onClose={() => setCreateFor(null)}
        onCreated={handleCreated}
      />
    </div>
  );
}

// Danh sách thành viên. Chỉ trưởng nhóm đổi được vai trò người khác (reviewer ↔ member), không đổi của chính mình.
function MembersList({ project, myId, myRole, onChanged }) {
  const { t } = useT();
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const canEdit = myRole === 'leader';

  const order = { leader: 0, reviewer: 1, member: 2 };
  const members = [...project.members].sort((a, b) => order[a.role] - order[b.role] || a.full_name.localeCompare(b.full_name));

  const update = async (userId, role) => {
    setBusyId(userId);
    setError('');
    try {
      await changeRole(project.id, userId, role);
      onChanged?.();
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="max-w-2xl space-y-3">
      {canEdit && <p className="text-sm text-muted">{t('workspace.role_hint')}</p>}
      {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <ul className="divide-y overflow-hidden rounded-xl border bg-panel">
        {members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 px-4 py-3">
            <Avatar name={m.full_name} url={m.avatar_url} size="md" />
            <span className="min-w-0 flex-1 truncate font-medium text-fg">
              {m.full_name}
              {m.user_id === myId && <span className="ml-1.5 text-xs font-normal text-accent">{t('dashboard.you')}</span>}
            </span>
            {canEdit && m.role !== 'leader' && m.user_id !== myId ? (
              <select
                value={m.role}
                disabled={busyId === m.user_id}
                onChange={(e) => update(m.user_id, e.target.value)}
                className={`rounded-lg border bg-panel-2 px-2 py-1.5 text-sm text-fg ${FOCUS_RING} disabled:opacity-60`}
              >
                <option value="reviewer">{t('role.reviewer')}</option>
                <option value="member">{t('role.member')}</option>
              </select>
            ) : (
              <span className="rounded-full border px-2.5 py-0.5 text-xs text-fg-2">{t('role.' + m.role)}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Xóa nhóm (chỉ trưởng nhóm). Phải gõ lại đúng tên nhóm mới bấm được, vì xóa rồi không khôi phục được.
function DeleteProject({ project, onDeleted }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const matches = typed.trim() === project.name.trim();

  const close = () => {
    if (busy) return;
    setOpen(false);
    setTyped('');
    setError('');
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteProject(project.id);
      setOpen(false);
      onDeleted?.();
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  };

  return (
    <section className="max-w-2xl rounded-xl border border-red-500/30 bg-red-500/5 p-4">
      <h2 className="font-semibold text-red-700 dark:text-red-300">{t('workspace.danger_title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('workspace.danger_hint')}</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 rounded-lg border border-red-500/50 px-3.5 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-500/10 dark:text-red-300"
      >
        {t('workspace.delete_button')}
      </button>

      <Modal
        open={open}
        onClose={close}
        size="md"
        title={<h2 className="text-lg font-semibold text-fg">{t('workspace.delete_confirm_title', { name: project.name })}</h2>}
      >
        <form onSubmit={handleDelete} className="space-y-4" noValidate>
          <p className="text-sm text-muted">{t('workspace.danger_hint')}</p>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-fg">{t('workspace.delete_confirm_label')}</span>
            <span className="block select-all font-mono text-xs text-fg-2">{project.name}</span>
            <input
              className={FIELD}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoFocus
              disabled={busy}
            />
          </label>
          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} disabled={busy} className="rounded-lg border px-3.5 py-2 text-sm text-fg hover:bg-hover disabled:opacity-60">
              {t('detail.cancel')}
            </button>
            <button
              type="submit"
              disabled={!matches || busy}
              className="rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? '…' : t('workspace.delete_confirm_button')}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
