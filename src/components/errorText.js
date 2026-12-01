// [Thành viên 2] Đổi lỗi từ service thành câu hiển thị theo ngôn ngữ (SPEC 4.1: API trả mã lỗi tiếng Anh).
//  - 'not_implemented' (service chưa làm xong) → báo chưa kết nối máy chủ
//  - mã có trong từ điển → t('errors.<mã>'); không có → câu lỗi chung
export function errorText(t, err, overrides = {}) {
  const code = typeof err === 'string' ? err : err?.code || err?.message || '';
  if (overrides[code]) return t(overrides[code]);
  if (code === 'not_implemented') return t('detail.not_ready');
  const key = 'errors.' + code;
  const text = t(key);
  return text === key ? t('detail.err_generic') : text;
}
