// [Thành viên 3] Test SPEC 8.4 cho src/app/api/_lib/scoring.js
import { describe, it, expect } from 'vitest';
import {
  normalizeContent,
  isTaskCommand,
  parseTaskCommand,
  containsHttpLink,
  isValidAttachmentUrl,
  computeHasAttachment,
  computeInteractionScore,
  isSubmittedLate,
  isAutoApproveDue,
  latestSubmitAt,
} from '../src/app/api/_lib/scoring.js';
import { toDeadline } from '../src/lib/time.js';

const A = 'user-a';
const B = 'user-b';
const C = 'user-c';
const PROJECT = '11111111-1111-1111-1111-111111111111';
const NOW_NOV = new Date('2026-11-20T03:00:00Z'); // 20/11/2026 10:00 giờ VN

// ---------------------------------------------------------------------------
describe('normalizeContent', () => {
  it('bỏ khoảng trắng thừa', () => {
    expect(normalizeContent('  xin   chào \n  cả nhóm  ')).toBe('xin chào cả nhóm');
  });
  it('null/undefined → chuỗi rỗng', () => {
    expect(normalizeContent(null)).toBe('');
    expect(normalizeContent(undefined)).toBe('');
  });
});

// ---------------------------------------------------------------------------
describe('Tách lệnh giao việc (2.6)', () => {
  it('nhận /giaoviec', () => {
    const r = parseTaskCommand('/giaoviec @An | Viết báo cáo | 25/11', [B], NOW_NOV);
    expect(r).toEqual({ ok: true, assigneeId: B, title: 'Viết báo cáo', date: '2026-11-25' });
  });

  it('nhận /TASK (không phân biệt hoa thường)', () => {
    const r = parseTaskCommand('/TASK @An | Write report | 25/11', [B], NOW_NOV);
    expect(r.ok).toBe(true);
    expect(r.title).toBe('Write report');
  });

  it('/taskabc không phải lệnh', () => {
    expect(isTaskCommand('/taskabc hello')).toBe(false);
    expect(parseTaskCommand('/taskabc @An | x | 25/11', [B], NOW_NOV)).toBeNull();
  });

  it('tin thường không phải lệnh → null', () => {
    expect(parseTaskCommand('chào cả nhóm', [], NOW_NOV)).toBeNull();
  });

  it('thiếu phần → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec @An | 25/11', [B], NOW_NOV)).toEqual({ ok: false, error: 'command_syntax' });
    expect(parseTaskCommand('/giaoviec', [B], NOW_NOV)).toEqual({ ok: false, error: 'command_syntax' });
  });

  it('phần đầu không bắt đầu bằng @ → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec An | Viết | 25/11', [B], NOW_NOV).error).toBe('command_syntax');
  });

  it('nội dung rỗng → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec @An |   | 25/11', [B], NOW_NOV).error).toBe('command_syntax');
  });

  it('nội dung chứa dấu | vẫn giữ nguyên', () => {
    const r = parseTaskCommand('/task @An | Làm slide | phần A | phần B | 25/11', [B], NOW_NOV);
    expect(r.ok).toBe(true);
    expect(r.title).toBe('Làm slide | phần A | phần B');
  });

  it('0 người được tag → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec @An | Viết | 25/11', [], NOW_NOV).error).toBe('command_syntax');
  });

  it('2 người được tag → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec @An @Bình | Viết | 25/11', [B, C], NOW_NOV).error).toBe('command_syntax');
  });

  it('tag trùng 1 người 2 lần vẫn tính là 1', () => {
    expect(parseTaskCommand('/giaoviec @An | Viết | 25/11', [B, B], NOW_NOV).ok).toBe(true);
  });

  it('ngày sai dạng hoặc không có thật (31/02) → lỗi cú pháp', () => {
    expect(parseTaskCommand('/giaoviec @An | Viết | 31/02', [B], NOW_NOV).error).toBe('command_syntax');
    expect(parseTaskCommand('/giaoviec @An | Viết | mai', [B], NOW_NOV).error).toBe('command_syntax');
  });

  it('ngày đã qua → date_past', () => {
    expect(parseTaskCommand('/giaoviec @An | Viết | 01/11', [B], NOW_NOV)).toEqual({ ok: false, error: 'date_past' });
  });

  it('đang tháng 12, nhập 15/01 → tháng 1 năm sau', () => {
    const dec = new Date('2026-12-10T03:00:00Z');
    expect(parseTaskCommand('/giaoviec @An | Viết | 15/01', [B], dec).date).toBe('2027-01-15');
  });
});

// ---------------------------------------------------------------------------
describe('Link & file đính kèm', () => {
  it('nhận link http/https thật', () => {
    expect(containsHttpLink('xem https://docs.google.com/abc nhé')).toBe(true);
    expect(containsHttpLink('http://abc.com')).toBe(true);
  });

  it('link giả không được tính', () => {
    expect(containsHttpLink('xem http//abc nhé')).toBe(false);
    expect(containsHttpLink('vào abc.com mà xem')).toBe(false);
    expect(containsHttpLink('ftp://abc.com/file')).toBe(false);
  });

  const path = `${PROJECT}/0f8fad5b-d9cb-469f-a165-70867728950e-bao-cao.pdf`;

  it('đường dẫn Storage đúng nhóm → hợp lệ', () => {
    expect(isValidAttachmentUrl(path, PROJECT)).toBe(true);
  });

  it('đường dẫn Storage sai nhóm → không hợp lệ', () => {
    expect(isValidAttachmentUrl(path, '22222222-2222-2222-2222-222222222222')).toBe(false);
    expect(isValidAttachmentUrl(`${PROJECT}/bao-cao.pdf`, PROJECT)).toBe(false);
  });

  it('messages không nhận link ngoài, task_updates thì nhận', () => {
    expect(isValidAttachmentUrl('https://figma.com/x', PROJECT)).toBe(false);
    expect(isValidAttachmentUrl('https://figma.com/x', PROJECT, { allowExternal: true })).toBe(true);
  });

  it('không có file → hợp lệ', () => {
    expect(isValidAttachmentUrl(null, PROJECT)).toBe(true);
  });

  it('has_attachment do server tự đặt', () => {
    expect(computeHasAttachment({ attachmentUrl: path, content: 'file đây' })).toBe(true);
    expect(computeHasAttachment({ attachmentUrl: null, content: 'link https://a.com' })).toBe(true);
    expect(computeHasAttachment({ attachmentUrl: null, content: 'link http//a.com' })).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('Chấm điểm interaction_score (2.7)', () => {
  const T0 = '2026-11-20T03:00:00Z';
  const base = {
    senderId: A,
    content: 'Mình đã xong phần giao diện đăng nhập',
    createdAt: T0,
  };

  it('tin hợp lệ cơ bản → 1 điểm', () => {
    expect(computeInteractionScore(base)).toBe(1);
  });

  it('tin của bot → 0', () => {
    expect(computeInteractionScore({ ...base, senderId: null })).toBe(0);
  });

  it('tin lệnh giao việc → 0', () => {
    expect(computeInteractionScore({ ...base, content: '/giaoviec @An | Viết báo cáo dài | 25/11', mentionIds: [B] })).toBe(0);
  });

  it('tin dưới 10 ký tự → 0', () => {
    expect(computeInteractionScore({ ...base, content: 'ok' })).toBe(0);
    expect(computeInteractionScore({ ...base, content: 'haha' })).toBe(0);
    expect(computeInteractionScore({ ...base, content: '   ừ   ừ   ' })).toBe(0);
  });

  it('gửi trong vòng 10 giây sau tin hợp lệ trước → 0', () => {
    expect(computeInteractionScore({ ...base, lastValidAt: '2026-11-20T02:59:55Z' })).toBe(0);
  });

  it('gửi sau đúng 10 giây → được tính', () => {
    expect(computeInteractionScore({ ...base, lastValidAt: '2026-11-20T02:59:50Z' })).toBe(1);
  });

  it('trùng y nguyên tin trước (kể cả khác khoảng trắng) → 0', () => {
    expect(computeInteractionScore({ ...base, previousContent: '  Mình đã xong   phần giao diện đăng nhập ' })).toBe(0);
  });

  it('tag người khác → +1', () => {
    expect(computeInteractionScore({ ...base, mentionIds: [B] })).toBe(2);
  });

  it('tự tag chính mình → không cộng', () => {
    expect(computeInteractionScore({ ...base, mentionIds: [A] })).toBe(1);
  });

  it('reply người khác → +1', () => {
    expect(computeInteractionScore({ ...base, replyToSenderId: B })).toBe(2);
  });

  it('tự reply chính mình hoặc reply bot → không cộng', () => {
    expect(computeInteractionScore({ ...base, replyToSenderId: A })).toBe(1);
    expect(computeInteractionScore({ ...base, replyToSenderId: null })).toBe(1);
  });

  it('có file/link → +2', () => {
    expect(computeInteractionScore({ ...base, hasAttachment: true })).toBe(3);
  });

  it('link giả http//abc → không được +2', () => {
    const content = 'Xem bản nháp ở http//abc nhé';
    const hasAttachment = computeHasAttachment({ attachmentUrl: null, content });
    expect(computeInteractionScore({ ...base, content, hasAttachment })).toBe(1);
  });

  it('đủ mọi điều kiện → tối đa 5 điểm', () => {
    expect(computeInteractionScore({
      ...base,
      mentionIds: [B, C],
      replyToSenderId: B,
      hasAttachment: true,
      lastValidAt: '2026-11-20T02:00:00Z',
      previousContent: 'tin khác hoàn toàn',
    })).toBe(5);
  });
});

// ---------------------------------------------------------------------------
describe('Trễ hạn (2.3)', () => {
  const deadline = toDeadline('2026-11-25');

  it('gửi duyệt 23:59 giờ VN ngày hạn → đúng hạn', () => {
    expect(isSubmittedLate('2026-11-25T23:59:00+07:00', deadline)).toBe(false);
  });

  it('gửi duyệt 00:30 giờ VN ngày hôm sau → trễ hạn', () => {
    expect(isSubmittedLate('2026-11-26T00:30:00+07:00', deadline)).toBe(true);
  });

  it('chưa gửi → chưa xét', () => {
    expect(isSubmittedLate(null, deadline)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('Tự duyệt 48h (2.4)', () => {
  const OWNER = 'owner';
  const leaderTask = { status: 'in_review', assignee_id: OWNER };

  // Trưởng nhóm gửi duyệt 18/11, bị yêu cầu sửa (giữ mốc), gửi lại lần 2 ngày 20/11 08:00 UTC.
  const updates = [
    { action_type: 'update', created_at: '2026-11-17T08:00:00Z' },
    { action_type: 'submit', created_at: '2026-11-18T08:00:00Z' },
    { action_type: 'request_changes', created_at: '2026-11-19T08:00:00Z' },
    { action_type: 'update', created_at: '2026-11-20T07:00:00Z' },
    { action_type: 'submit', created_at: '2026-11-20T08:00:00Z' },
  ];

  it('lấy đúng bản ghi submit gần nhất', () => {
    expect(latestSubmitAt(updates)).toBe('2026-11-20T08:00:00Z');
  });

  it('gửi lại lần 2: chưa đủ 48h tính từ lần gửi mới nhất → chưa tự duyệt', () => {
    // Đã quá 48h tính từ lần gửi ĐẦU (18/11) nhưng mới 24h từ lần gửi thứ 2
    expect(isAutoApproveDue(leaderTask, OWNER, updates, new Date('2026-11-21T08:00:00Z'))).toBe(false);
  });

  it('quá 48h từ lần gửi mới nhất → tự duyệt', () => {
    expect(isAutoApproveDue(leaderTask, OWNER, updates, new Date('2026-11-22T08:00:01Z'))).toBe(true);
  });

  it('không tự duyệt công việc của thành viên', () => {
    const memberTask = { status: 'in_review', assignee_id: 'member-1' };
    expect(isAutoApproveDue(memberTask, OWNER, updates, new Date('2026-12-30T00:00:00Z'))).toBe(false);
  });

  it('không tự duyệt khi không ở trạng thái in_review', () => {
    const t = { status: 'needs_changes', assignee_id: OWNER };
    expect(isAutoApproveDue(t, OWNER, updates, new Date('2026-12-30T00:00:00Z'))).toBe(false);
  });
});
