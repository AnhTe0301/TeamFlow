// [Tech Lead] File đính kèm (SPEC 5.2). Bucket private, đường dẫn {project_id}/{uuid}-{tên_file}.
import { supabase } from './supabaseClient';

export const BUCKET = 'teamflow-attachments';
const SIGNED_URL_SECONDS = 60 * 60; // 1 giờ

// Upload file của người dùng, trả về ĐƯỜNG DẪN (lưu vào DB), không phải link công khai.
export async function uploadFile(projectId, file) {
  const path = `${projectId}/${crypto.randomUUID()}-${file.name}`;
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
