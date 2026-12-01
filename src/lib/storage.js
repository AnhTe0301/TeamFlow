// [Tech Lead] File đính kèm (SPEC 5.2). Bucket private, đường dẫn {project_id}/{uuid}-{tên_file}.
import { supabase } from './supabaseClient';

export const BUCKET = 'teamflow-attachments';
const SIGNED_URL_SECONDS = 60 * 60; // 1 giờ

// Tên file an toàn cho Supabase Storage: bỏ dấu tiếng Việt, ký tự lạ → '-', giữ đuôi file.
// "Báo cáo tuần 1 (bản cuối).pdf" → "Bao-cao-tuan-1-ban-cuoi.pdf"
export function safeFileName(name = '') {
  const ascii = String(name)
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // bỏ dấu
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-');                // ký tự khác → '-'
  const dot = ascii.lastIndexOf('.');
  const base = (dot > 0 ? ascii.slice(0, dot) : ascii)
    .replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80) || 'file';
  const ext = dot > 0 ? ascii.slice(dot + 1).replace(/[^A-Za-z0-9]/g, '').slice(0, 10) : '';
  return ext ? `${base}.${ext}` : base;
}

// Upload file của người dùng, trả về ĐƯỜNG DẪN (lưu vào DB), không phải link công khai.
export async function uploadFile(projectId, file) {
  const path = `${projectId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file);
  if (error) throw error;
  return path;
}

// Đổi đường dẫn thành link xem tạm 1 giờ. Link ngoài http(s) thì trả nguyên.
export async function getFileUrl(path) {
  if (/^https?:\/\//.test(path)) return path;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}
