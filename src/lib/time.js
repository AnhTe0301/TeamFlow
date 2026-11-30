// [Tech Lead] Hàm thời gian theo giờ Việt Nam (UTC+7) — SPEC 2.0 / 2.3.
// Dùng chung cho src/app/api/ và src/services/. Không tự viết lại ở chỗ khác.
// Tham số `now` chỉ để viết test (giả lập "hôm nay"); code thật bỏ trống.

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

// Date "dịch sang giờ VN": đọc bằng getUTC*() sẽ ra giờ VN.
const toVN = (date) => new Date(new Date(date).getTime() + VN_OFFSET_MS);
const ymd = (d) => d.toISOString().slice(0, 10);

// Ngày hiện tại theo giờ VN, dạng 'YYYY-MM-DD'.
export function todayVN(now = new Date()) {
  return ymd(toVN(now));
}

// 'YYYY-MM-DD' → 'YYYY-MM-DDT23:59:59+07:00'
export function toDeadline(dateStr) {
  return `${dateStr}T23:59:59+07:00`;
}

// 'DD/MM' → 'YYYY-MM-DD'. Lỗi: Error('invalid_input') nếu sai dạng / ngày không có thật,
// Error('date_past') nếu ngày đã qua (hôm nay vẫn hợp lệ).
export function parseDDMM(text, now = new Date()) {
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(text).trim());
  if (!m) throw new Error('invalid_input');
  const day = Number(m[1]);
  const month = Number(m[2]);

  const today = todayVN(now);
  let year = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));
  if (currentMonth === 12 && (month === 1 || month === 2)) year += 1;

  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) throw new Error('invalid_input');

  const result = ymd(d);
  if (result < today) throw new Error('date_past');
  return result;
}

// Ngày thứ Hai (giờ VN) của tuần chứa thời điểm isoTime, dạng 'YYYY-MM-DD'.
export function weekStartVN(isoTime) {
  const d = toVN(isoTime);
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - daysSinceMonday);
  return ymd(d);
}
