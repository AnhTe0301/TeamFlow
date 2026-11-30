// [Thành viên 3] Cron tự duyệt việc của trưởng nhóm sau 48h — SPEC 2.4. Khai báo lịch ở vercel.json.
// Chỉ chạy khi header Authorization: Bearer ${CRON_SECRET} đúng. Trả { approved: n }.
import { NextResponse } from 'next/server';

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ error: 'not_implemented' }, { status: 501 });
}
