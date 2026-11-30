// [Thành viên 3] POST: gửi tin, chấm điểm 2.7, xử lý /giaoviec và /task 2.6
// Lỗi luôn trả { error: '<mã lỗi>' } theo bảng 4.1.
import { NextResponse } from 'next/server';

export async function POST(req) {
  return NextResponse.json({ error: 'not_implemented' }, { status: 501 });
}

