// [Thành viên 2] Kiểu chung cho ô nhập / ô chọn / ô soạn chữ (DESIGN.md › Inputs / Fields).
// Mọi ô nhập trong app dùng cùng một trạng thái focus: viền `accent` + vòng 2px `accent` 30%,
// để người dùng bàn phím luôn thấy rõ mình đang ở ô nào, ở cả nền sáng và nền tối.
export const FOCUS_RING = 'outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30';

// Ô nhập đầy đủ: viền 1px, nền panel-2, bo 8px, chữ 14px
export const FIELD = `w-full rounded-lg border bg-panel-2 px-3 py-2 text-sm text-fg ${FOCUS_RING} disabled:cursor-not-allowed disabled:opacity-60`;
