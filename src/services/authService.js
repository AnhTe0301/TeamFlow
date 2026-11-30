// [Thành viên 3] Đăng ký / đăng nhập / đăng xuất bằng Supabase Auth (SPEC 3 Bảng 1, 8.2).
// UI chỉ gọi các hàm này, không gọi supabase.auth trực tiếp. Trạng thái đăng nhập lấy từ useAuth() trong src/lib/auth.js.
import { supabase } from '@/lib/supabaseClient';

// TODO(TV3): supabase.auth.signUp({ email, password, options: { data: { full_name } } })
export async function signUp(email, password, fullName) { throw new Error('not_implemented'); }

// TODO(TV3): supabase.auth.signInWithPassword({ email, password })
export async function signIn(email, password) { throw new Error('not_implemented'); }

// TODO(TV3): supabase.auth.signOut()
export async function signOut() { throw new Error('not_implemented'); }

// Trả về session hiện tại (session.access_token dùng cho header Authorization khi gọi /api).
export async function getSession() {
  if (!supabase) return null; // chưa có .env.local → chạy bằng mockData
  const { data } = await supabase.auth.getSession();
  return data.session;
}
