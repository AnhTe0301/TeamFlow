'use client';
// [Thành viên 2] Không gian nhóm: bảng công việc + chat.
// Đã làm: bảng công việc + nhãn hạn (Bước 3), cửa sổ Chi tiết công việc + Dòng thời gian + nút hành động (Bước 4).
// Cần làm: form chat + popup @, modal Tạo công việc (Bước 5).
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { getProject } from '@/services/projectService';
import { getTasks } from '@/services/taskService';
import { getMessages } from '@/services/chatService';
import { currentUser as demoUser } from '@/data/mockData';
import TaskBoard from '@/components/TaskBoard';
import TaskDetailModal from '@/components/TaskDetailModal';
import ChatBubble from '@/components/ChatBubble';

export default function WorkspaceView() {
  const { id } = useParams();
  const { t } = useT();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [messages, setMessages] = useState([]);
  const [openTaskId, setOpenTaskId] = useState(null);
  // Chỉ dùng khi chạy dữ liệu mẫu (chưa đăng nhập thật): chọn "xem với tư cách" ai để thử quyền.
  const [demoUserId, setDemoUserId] = useState(demoUser.id);

  useEffect(() => {
    getProject(id).then(setProject);
    getTasks(id).then(setTasks);
    getMessages(id).then(setMessages);
  }, [id]);

  if (!project) return null;

  const isDemo = !user;
  const myId = user?.id ?? demoUserId;
  const myRole = project.members.find((m) => m.user_id === myId)?.role ?? project.my_role;
  const openTask = tasks.find((task) => task.id === openTaskId) ?? null;

  // Sau khi bấm nút trong cửa sổ chi tiết: thay công việc cũ bằng bản mới, giữ thứ tự theo hạn chót
  const handleTaskChange = (updated) => {
    setTasks((list) =>
      list.map((task) => (task.id === updated.id ? { ...task, ...updated } : task)).sort((a, b) => a.deadline.localeCompare(b.deadline))
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-bold">{project.name}</h1>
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
        <TaskBoard tasks={tasks} onOpenTask={(task) => setOpenTaskId(task.id)} />
        <section className="space-y-2">
          <h2 className="font-semibold">{t('workspace.chat')}</h2>
          {messages.map((m) => <ChatBubble key={m.id} message={m} />)}
        </section>
      </div>

      {openTask && (
        <TaskDetailModal
          task={openTask}
          project={project}
          myId={myId}
          myRole={myRole}
          onClose={() => setOpenTaskId(null)}
          onTaskChange={handleTaskChange}
        />
      )}
    </div>
  );
}