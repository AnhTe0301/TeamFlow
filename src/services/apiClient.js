// [Thành viên 3] Phần dùng chung cho các service (SPEC 4.1, 8.2).
//
// Ba chế độ:
//  1. Chưa có .env.local (supabase = null)      → "demo": đọc mockData, ghi báo 'not_implemented'.
//  2. Có Supabase nhưng CHƯA đăng nhập          → "demo": đọc mockData, ghi báo 'unauthorized'.
//  3. Đã đăng nhập                              → "live": đọc Supabase (RLS lo phần chặn), ghi qua /api kèm token.
//
// Mọi lỗi ném ra là ServiceError có `code` = mã lỗi tiếng Anh, UI hiển thị bằng t('errors.' + code).
// Dùng import tương đối (không dùng '@/') để Vitest chạy được.
import { supabase } from '../lib/supabaseClient.js';

export class ServiceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// Phiên đăng nhập hiện tại (null nếu chưa đăng nhập / chưa cấu hình Supabase).
export async function currentSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session ?? null;
}

// Có đang đọc dữ liệu thật không. Trả về session để dùng tiếp (user.id, access_token).
export async function liveSession() {
  return currentSession();
}

// Lỗi khi đọc Supabase → ServiceError.
export function readError(error) {
  const msg = String(error?.message ?? '');
  if (error?.code === 'PGRST301' || /jwt/i.test(msg)) return new ServiceError('unauthorized');
  if (error?.code === '22P02') return new ServiceError('invalid_input');
  return new ServiceError('server_error');
}

// Ném lỗi nếu truy vấn Supabase lỗi, trả về data.
export function unwrap({ data, error }) {
  if (error) throw readError(error);
  return data;
}

// Đọc hết các dòng (Supabase trả tối đa 1000 dòng mỗi lần). makeQuery() phải tạo truy vấn MỚI mỗi lần gọi.
export async function fetchAll(makeQuery, pageSize = 1000) {
  const all = [];
  for (let from = 0; ; from += pageSize) {
    const rows = unwrap(await makeQuery().range(from, from + pageSize - 1));
    all.push(...rows);
    if (rows.length < pageSize) return all;
  }
}

// Gọi API của server kèm token. Thành công trả JSON, lỗi ném ServiceError(mã lỗi server trả về).
export async function callApi(method, path, body) {
  if (!supabase) throw new ServiceError('not_implemented');
  const session = await currentSession();
  if (!session?.access_token) throw new ServiceError('unauthorized');

  let res;
  try {
    res = await fetch(path, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${session.access_token}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ServiceError('server_error'); // mất mạng / server không trả lời
  }

  let json = null;
  try {
    json = await res.json();
  } catch {
    // body không phải JSON
  }
  if (!res.ok) throw new ServiceError(json?.error || (res.status === 401 ? 'unauthorized' : 'server_error'));
  return json;
}

export { supabase };
