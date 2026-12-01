// [Thành viên 3] Chat: đọc bằng supabaseClient, gửi qua /api, nghe tin mới bằng Realtime — SPEC 2.6, 6.
// Tin nhắn sắp xếp cũ → mới, tải 50 tin gần nhất. Chưa đăng nhập → dữ liệu mẫu.
import { messages as mockMessages } from '../data/mockData.js';
import { supabase, liveSession, unwrap, callApi } from './apiClient.js';
import { buildMessage, byId, uniq } from './shapes.js';

export const PAGE_SIZE = 50;

// Ghép messages + sender + linked_task thành shape `message`.
async function attachDetails(rows) {
  if (rows.length === 0) return [];
  const userIds = uniq(rows.map((m) => m.sender_id));
  const taskIds = uniq(rows.map((m) => m.linked_task_id));
  const users = userIds.length
    ? unwrap(await supabase.from('users').select('id, full_name, avatar_url').in('id', userIds))
    : [];
  const tasks = taskIds.length
    ? unwrap(await supabase.from('tasks').select('id, title, status, deadline').in('id', taskIds))
    : [];
  return rows.map((m) => buildMessage(m, byId(users), byId(tasks)));
}

export async function getMessages(projectId) {
  const session = await liveSession();
  if (!session) return mockMessages.filter((m) => m.project_id === projectId).slice(-PAGE_SIZE);
  const latest = unwrap(await supabase
    .from('messages').select('*').eq('project_id', projectId)
    .order('created_at', { ascending: false }).limit(PAGE_SIZE));
  return attachDetails(latest.reverse()); // cũ → mới
}

// Đọc 1 tin kèm sender + linked_task (dùng khi nhận sự kiện Realtime).
export async function getMessage(messageId) {
  const row = unwrap(await supabase.from('messages').select('*').eq('id', messageId).maybeSingle());
  if (!row) return null;
  const [message] = await attachDetails([row]);
  return message;
}

// POST /api/messages { project_id, content, reply_to_id?, mention_ids?, attachment_url? } → message
export async function sendMessage(body) {
  return callApi('POST', '/api/messages', body);
}

// Nghe tin mới của nhóm. Sự kiện Realtime chỉ có cột thô → đọc lại tin kèm sender + linked_task rồi gọi onMessage.
// Trả về hàm hủy đăng ký.
export function subscribeMessages(projectId, onMessage) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`messages:${projectId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `project_id=eq.${projectId}` },
      async (payload) => {
        try {
          const message = await getMessage(payload.new.id);
          if (message) onMessage(message);
        } catch {
          // lỗi đọc lại 1 tin: bỏ qua, lần tải sau sẽ có
        }
      },
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
