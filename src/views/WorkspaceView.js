'use client';
// [Thành viên 2] Không gian nhóm: bảng công việc + chat.
// Đã làm: bảng công việc có lọc trạng thái, nhãn Sắp đến hạn / Quá hạn (Bước 3).
// Cần làm: modal chi tiết + Dòng thời gian, các nút hành động theo bảng 2.2/2.4, form chat + popup @, modal Tạo công việc.
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { getProject } from '@/services/projectService';
import { getTasks } from '@/services/taskService';
import { getMessages } from '@/services/chatService';
import TaskBoard from '@/components/TaskBoard';
import ChatBubble from '@/components/ChatBubble';

export default function WorkspaceView() {
  const { id } = useParams();
  const { t } = useT();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    getProject(id).then(setProject);
    getTasks(id).then(setTasks);
    getMessages(id).then(setMessages);
  }, [id]);

  if (!project) return null;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{project.name}</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <TaskBoard tasks={tasks} />
        <section className="space-y-2">
          <h2 className="font-semibold">{t('workspace.chat')}</h2>
          {messages.map((m) => <ChatBubble key={m.id} message={m} />)}
        </section>
      </div>
    </div>
  );
}