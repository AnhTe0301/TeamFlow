'use client';
// [Thành viên 2] Không gian nhóm: bảng công việc + khung chat.
//  - Bảng công việc có lọc trạng thái, nhãn hạn (Bước 3), nút "Tạo công việc".
//  - Cửa sổ Chi tiết công việc + Dòng thời gian + nút hành động (Bước 4).
//  - Khung chat: popup @, trả lời, file, thẻ công việc, "Tạo công việc" từ tin nhắn (Bước 5).
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { getProject } from '@/services/projectService';
import { getTasks, getTask } from '@/services/taskService';
import { currentUser as demoUser } from '@/data/mockData';
import TaskBoard from '@/components/TaskBoard';
import TaskDetailModal from '@/components/TaskDetailModal';
import CreateTaskModal from '@/components/CreateTaskModal';
import ChatPanel from '@/components/ChatPanel';

const byDeadline = (a, b) => a.deadline.localeCompare(b.deadline);

export default function WorkspaceView() {
  const { id } = useParams();
  const { t } = useT();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [openTaskId, setOpenTaskId] = useState(null);
  const [createFor, setCreateFor] = useState(null); // null = đóng; { title } = đang mở
  // Chỉ dùng khi chạy dữ liệu mẫu (chưa đăng nhập thật): chọn "xem với tư cách" ai để thử quyền.
  const [demoUserId, setDemoUserId] = useState(demoUser.id);

  useEffect(() => {
    getProject(id).then(setProject);
    getTasks(id).then(setTasks);
  }, [id]);

  if (!project) return null;

  const isDemo = !user;
  const myId = user?.id ?? demoUserId;
  const myRole = project.members.find((m) => m.user_id === myId)?.role ?? project.my_role;
  const openTask = tasks.find((task) => task.id === openTaskId) ?? null;

  // Thay công việc cũ bằng bản mới (hoặc thêm nếu chưa có), giữ thứ tự theo hạn chót
  const upsertTask = (updated) => {
    if (!updated?.id) return;
    setTasks((list) => {
      const exists = list.some((task) => task.id === updated.id);
      const next = exists ? list.map((task) => (task.id === updated.id ? { ...task, ...updated } : task)) : [...list, updated];
      return next.sort(byDeadline);
    });
  };

  // Mở chi tiết từ thẻ công việc trong chat; chưa có trong danh sách thì tải về
  const openTaskById = async (taskId) => {
    if (!tasks.some((task) => task.id === taskId)) {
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

  const createButton = (
    <button
      type="button"
      onClick={() => setCreateFor({ title: '' })}
      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
    >
      ＋ {t('action.create_task')}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{project.name}</h1>
          <p className="text-xs text-slate-500">
            {t('dashboard.invite_code')}: <span className="font-mono font-semibold text-slate-700">{project.invite_code}</span> ·{' '}
            {t('role.' + myRole)}
          </p>
        </div>
        {isDemo && (
          <label className="flex items-center gap-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
            {t('detail.viewing_as')}
            <select className="rounded border bg-white px-1.5 py-0.5 text-xs" value={demoUserId} onChange={(e) => setDemoUserId(e.target.value)}>
              {project.members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name} ({t('role.' + m.role)})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <TaskBoard tasks={tasks} onOpenTask={(task) => setOpenTaskId(task.id)} actions={createButton} />
        <div className="md:sticky md:top-20 md:self-start">
          <ChatPanel
            project={project}
            myId={myId}
            onOpenTask={openTaskById}
            onCreateTaskFrom={(message) => setCreateFor({ title: message.content })}
          />
        </div>
      </div>

      {openTask && (
        <TaskDetailModal
          task={openTask}
          project={project}
          myId={myId}
          myRole={myRole}
          onClose={() => setOpenTaskId(null)}
          onTaskChange={upsertTask}
        />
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