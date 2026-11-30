// [Thành viên 3] Test SPEC 8.4 cho src/lib/time.js
import { describe, it, expect } from 'vitest';
import { todayVN, toDeadline, parseDDMM, weekStartVN } from '../src/lib/time.js';

describe('todayVN', () => {
  it('17:30 UTC đã là ngày hôm sau ở VN', () => {
    expect(todayVN(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12-01');
  });
  it('16:59 UTC vẫn là ngày hôm đó ở VN', () => {
    expect(todayVN(new Date('2026-11-30T16:59:00Z'))).toBe('2026-11-30');
  });
});

describe('toDeadline', () => {
  it('đặt giờ chót 23:59:59 giờ VN', () => {
    expect(toDeadline('2026-12-05')).toBe('2026-12-05T23:59:59+07:00');
  });
});

describe('parseDDMM (2.3)', () => {
  const nov = new Date('2026-11-20T03:00:00Z'); // 20/11/2026 giờ VN
  const dec = new Date('2026-12-10T03:00:00Z'); // 10/12/2026 giờ VN

  it('đang tháng 12, nhập 15/01 → tháng 1 năm sau', () => {
    expect(parseDDMM('15/01', dec)).toBe('2027-01-15');
  });

  it('đang tháng 12, nhập 28/02 → tháng 2 năm sau', () => {
    expect(parseDDMM('28/02', dec)).toBe('2027-02-28');
  });

  it('đang tháng 11, nhập 01/11 (đã qua) → date_past', () => {
    expect(() => parseDDMM('01/11', nov)).toThrow('date_past');
  });

  it('đang tháng 11, nhập 15/01 → không cộng năm nên là ngày đã qua', () => {
    expect(() => parseDDMM('15/01', nov)).toThrow('date_past');
  });

  it('nhập đúng hôm nay vẫn hợp lệ', () => {
    expect(parseDDMM('20/11', nov)).toBe('2026-11-20');
  });

  it('nhập 31/02 → lỗi cú pháp', () => {
    expect(() => parseDDMM('31/02', nov)).toThrow('invalid_input');
  });

  it('sai dạng → lỗi cú pháp', () => {
    expect(() => parseDDMM('2026-12-01', nov)).toThrow('invalid_input');
    expect(() => parseDDMM('abc', nov)).toThrow('invalid_input');
  });
});

describe('weekStartVN (2.8)', () => {
  it('Chủ Nhật 23:30 và thứ Hai 00:30 giờ VN rơi vào 2 tuần khác nhau', () => {
    const sunday = weekStartVN('2026-11-29T23:30:00+07:00');
    const monday = weekStartVN('2026-11-30T00:30:00+07:00');
    expect(sunday).toBe('2026-11-23');
    expect(monday).toBe('2026-11-30');
    expect(sunday).not.toBe(monday);
  });

  it('thứ Hai 00:30 giờ VN (vẫn là Chủ Nhật theo UTC) vẫn thuộc tuần mới', () => {
    // 2026-11-29T17:30:00Z = thứ Hai 30/11 00:30 giờ VN
    expect(weekStartVN('2026-11-29T17:30:00Z')).toBe('2026-11-30');
  });
});
