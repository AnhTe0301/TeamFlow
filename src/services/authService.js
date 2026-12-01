// [Thành viên 3] Đăng ký / đăng nhập / đăng xuất bằng Supabase Auth (SPEC 3 Bảng 1, 8.2).
// UI chỉ gọi các hàm này, không gọi supabase.auth trực tiếp. Trạng thái đăng nhập lấy từ useAuth() trong src/lib/auth.js.
// Lỗi ném ra có `code`: invalid_credentials | email_taken | email_not_confirmed | invalid_input |
//                      server_error | not_implemented (chưa cấu hình Supabase).
import { supabase, ServiceError, currentSession } from './apiClient.js';

// Đổi lỗi của Supabase Auth thành mã lỗi của app.
export function mapAuthError(error) {
  const code = error?.code ?? '';
  const msg = String(error?.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'invalid_credentials';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'email_not_confirmed';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered')) return 'email_taken';
  if (code === 'email_provider_disabled' || code === 'signup_disabled') return 'signup_disabled';
  if (code === 'weak_password' || code === 'validation_failed' || code === 'email_address_invalid' ||
      msg.includes('password should be') || msg.includes('invalid email')) return 'invalid_input';
  return 'server_error';
}

function requireSupabase() {
  if (!supabase) throw new ServiceError('not_implemented');
}

export async function signUp(email, password, fullName) {
  requireSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }, // trigger trên auth.users lấy full_name từ đây
  });
  if (error) throw new ServiceError(mapAuthError(error));
  // Khi bật xác nhận email, Supabase không báo lỗi cho email đã tồn tại mà trả user không có identities
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new ServiceError('email_taken');
  }
  return data.user;
}

export async function signIn(email, password) {
  requireSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new ServiceError(mapAuthError(error));
  return data.user;
}

export async function signOut() {
  if (!supabase) return; // bản demo: không có gì để đăng xuất
  const { error } = await supabase.auth.signOut();
  if (error) throw new ServiceError(mapAuthError(error));
}

// Trả về session hiện tại (session.access_token dùng cho header Authorization khi gọi /api).
export async function getSession() {
  return currentSession();
}
