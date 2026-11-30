// [Thành viên 3] Hiện trả dữ liệu mẫu. Tin nhắn sắp xếp cũ → mới, 50 tin gần nhất (SPEC 6).
import { messages } from '@/data/mockData';

export async function getMessages(projectId) {
  return messages.filter((m) => m.project_id === projectId).slice(-50);
}

// TODO(TV3): POST /api/messages { project_id, content, reply_to_id?, mention_ids?, attachment_url? }
export async function sendMessage(body) { throw new Error('not_implemented'); }

// TODO(TV3): Realtime nghe INSERT messages theo project_id, đọc lại tin kèm sender + linked_task rồi gọi onMessage.
// Trả về hàm hủy đăng ký.
export function subscribeMessages(projectId, onMessage) {
  return () => {};
}
