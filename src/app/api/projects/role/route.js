// [Thành viên 3] PATCH: đổi role (chỉ leader) — SPEC 4.2
// Lỗi luôn trả { error: '<mã lỗi>' } theo bảng 4.1.
import { NextResponse } from 'next/server';

export async function PATCH(req) {
  return NextResponse.json({ error: 'not_implemented' }, { status: 501 });
}

