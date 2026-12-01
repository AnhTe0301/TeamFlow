// [Thành viên 2] Ảnh đại diện tròn. Không có ảnh thì hiện chữ cái đầu của tên (VD "Nguyễn Văn An" → "NA").
// Dùng chung cho thẻ công việc, chat, bảng điểm...
const SIZES = {
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

// Mỗi người một màu cố định (tính từ tên) để dễ nhận ra nhau.
const COLORS = [
  'bg-indigo-100 text-indigo-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
];

export function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function colorFor(name = '') {
  let sum = 0;
  for (const ch of name) sum += ch.codePointAt(0);
  return COLORS[sum % COLORS.length];
}

export default function Avatar({ name = '', url = null, size = 'md', className = '' }) {
  const sizeClass = SIZES[size] ?? SIZES.md;
  if (url) {
    return <img src={url} alt="" title={name} className={`${sizeClass} shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span
      title={name}
      className={`${sizeClass} ${colorFor(name)} inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
    >
      {initials(name)}
    </span>
  );
}