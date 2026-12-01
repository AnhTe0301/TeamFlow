'use client';
// [Thành viên 2] Dữ liệu dùng chung cho cả khung app (sidebar, Trang chủ, tìm kiếm, thông báo, trang nhóm):
//  - projects: nhóm của tôi; tasks: công việc của MỌI nhóm; messages: tin nhắn của mọi nhóm (để đếm tin nhắc tên).
//  - myId: người đang đăng nhập (useAuth). Chạy dữ liệu mẫu (chưa đăng nhập thật) thì chọn "xem với tư cách".
// Chỉ đọc qua src/services/ (SPEC 8.2), không gọi Supabase trực tiếp.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { getMyProjects } from '@/services/projectService';
import { getTasks } from '@/services/taskService';
import { getMessages, subscribeMessages } from '@/services/chatService';
import { currentUser as demoUser } from '@/data/mockData';

// Mỗi nhóm một màu cố định theo thứ tự trong danh sách (chấm màu ở sidebar, trang chủ...)
export const PROJECT_COLORS = ['#4f8dfd', '#f0a429', '#3fb950', '#e5534b', '#a371f7', '#2fbfbf', '#e26fb4', '#8b949e'];

const byDeadline = (a, b) => a.deadline.localeCompare(b.deadline);
const byCreated = (a, b) => a.created_at.localeCompare(b.created_at);

const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState(null); // null = đang tải
  const [tasks, setTasks] = useState([]);
  const [messages, setMessages] = useState([]);
  const [demoUserId, setDemoUserId] = useState(demoUser.id);
  const [version, setVersion] = useState(0); // tăng lên để tải lại

  const isDemo = !user;
  const myId = user?.id ?? demoUserId;

  // Tải nhóm → công việc + tin nhắn của từng nhóm
  useEffect(() => {
    let alive = true;
    const unsubs = [];
    (async () => {
      try {
        const list = (await getMyProjects()) ?? [];
        if (!alive) return;
        setProjects(list);
        const [taskLists, msgLists] = await Promise.all([
          Promise.all(list.map((p) => getTasks(p.id).catch(() => []))),
          Promise.all(list.map((p) => getMessages(p.id).catch(() => []))),
        ]);
        if (!alive) return;
        setTasks(taskLists.flat().sort(byDeadline));
        setMessages(msgLists.flat().sort(byCreated));
        for (const p of list) {
          const off = subscribeMessages(p.id, (msg) =>
            setMessages((old) => (old.some((m) => m.id === msg.id) ? old : [...old, msg]))
          );
          if (typeof off === 'function') unsubs.push(off);
        }
      } catch {
        if (alive) setProjects([]);
      }
    })();
    return () => {
      alive = false;
      unsubs.forEach((off) => off());
    };
  }, [user?.id, version]);

  const upsertTask = useCallback((task) => {
    if (!task?.id) return;
    setTasks((list) => {
      const exists = list.some((x) => x.id === task.id);
      const next = exists ? list.map((x) => (x.id === task.id ? { ...x, ...task } : x)) : [...list, task];
      return next.sort(byDeadline);
    });
  }, []);

  const addMessage = useCallback((msg) => {
    if (!msg?.id) return;
    setMessages((old) => (old.some((m) => m.id === msg.id) ? old : [...old, msg]));
  }, []);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(() => {
    const list = projects ?? [];
    const projectById = Object.fromEntries(list.map((p) => [p.id, p]));
    const colorOf = (projectId) => {
      const i = list.findIndex((p) => p.id === projectId);
      return PROJECT_COLORS[(i < 0 ? 0 : i) % PROJECT_COLORS.length];
    };
    const roleIn = (projectId) => {
      const p = projectById[projectId];
      return p?.members.find((m) => m.user_id === myId)?.role ?? p?.my_role ?? 'member';
    };
    const meIn = (projectId) => projectById[projectId]?.members.find((m) => m.user_id === myId) ?? null;
    // Tên của tôi (lấy từ danh sách thành viên nhóm đầu tiên có mình)
    const me =
      list.flatMap((p) => p.members).find((m) => m.user_id === myId) ??
      (user ? { user_id: user.id, full_name: user.user_metadata?.full_name || user.email || '', avatar_url: null } : null);

    return {
      loading: projects === null,
      projects: list,
      projectById,
      tasks,
      messages,
      myId,
      me,
      isDemo,
      demoUserId,
      setDemoUserId,
      colorOf,
      roleIn,
      meIn,
      upsertTask,
      addMessage,
      reload,
    };
  }, [projects, tasks, messages, myId, isDemo, demoUserId, user, upsertTask, addMessage, reload]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData phải nằm trong <AppDataProvider>');
  return ctx;
}
