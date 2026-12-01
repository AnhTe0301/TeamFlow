// [Thành viên 3] Test safeFileName trong src/lib/storage.js (tên file an toàn cho Supabase Storage)
import { describe, it, expect } from 'vitest';
import { safeFileName } from '../src/lib/storage.js';

describe('safeFileName', () => {
  it('bỏ dấu tiếng Việt, khoảng trắng và ngoặc thành "-"', () => {
    expect(safeFileName('Báo cáo tuần 1 (bản cuối).pdf')).toBe('Bao-cao-tuan-1-ban-cuoi.pdf');
  });
  it('đổi đ/Đ', () => {
    expect(safeFileName('Đề cương đồ án.docx')).toBe('De-cuong-do-an.docx');
  });
  it('tên đã sạch thì giữ nguyên', () => {
    expect(safeFileName('khao-sat_v2.pdf')).toBe('khao-sat_v2.pdf');
  });
  it('tên toàn ký tự lạ → "file" + đuôi', () => {
    expect(safeFileName('📄📄.png')).toBe('file.png');
  });
  it('không có đuôi', () => {
    expect(safeFileName('Ghi chú')).toBe('Ghi-chu');
  });
  it('tên rất dài bị cắt còn 80 ký tự, vẫn giữ đuôi', () => {
    const r = safeFileName('a'.repeat(200) + '.pdf');
    expect(r).toBe('a'.repeat(80) + '.pdf');
  });
  it('kết quả khớp quy tắc đường dẫn mà API kiểm tra (SPEC 5.2)', () => {
    const name = safeFileName('Bài nộp cuối kỳ.zip');
    const path = `p1/0f8fad5b-d9cb-469f-a165-70867728950e-${name}`;
    expect(/^p1\/[0-9a-f-]{36}-.+$/.test(path)).toBe(true);
  });
});
