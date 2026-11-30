// [Tech Lead] Supabase cho trình duyệt (Anon Key). Chỉ dùng để ĐỌC (RLS chặn ghi) + upload file + Auth.
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Chưa điền .env.local thì trả null để app vẫn chạy được với mockData.
export const supabase = url && anonKey ? createClient(url, anonKey) : null;
