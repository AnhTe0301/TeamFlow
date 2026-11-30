// [Thành viên 3] POST: tạo công việc (2.5) | PATCH: hành động theo bảng 2.2
// Lỗi luôn trả { error: '<mã lỗi>' } theo bảng 4.1.
import { NextResponse } from 'next/server';

export async function POST(req) {
  return NextResponse.json({ error: 'not_implemented' }, { status: 501 });
}

export async function PATCH(req) {
  return NextResponse.json({ error: 'not_implemented' }, { status: 501 });
}

