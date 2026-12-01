// [Thành viên 2] Ảnh đại diện tròn. Không có ảnh thì hiện chữ cái đầu của TÊN (chữ cuối trong họ tên):
// "Nguyễn Văn An" → "A", "Phạm Quốc Dũng" → "D". Mỗi người một màu cố định. Dùng chung toàn app.
const SIZES = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-6 w-6 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

const COLORS = ['#2f6fe4', '#a3670b', '#11806a', '#b0407e', '#7a4fd6', '#1d7f99', '#b4532a', '#4f6b2a'];

export function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words[words.length - 1][0].toUpperCase();
}

// Tên gọi (chữ cuối): "Nguyễn Văn An" → "An"
export function givenName(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words[words.length - 1] ?? '';
}

function colorFor(name = '') {
  let sum = 0;
  for (const ch of name) sum = (sum * 31 + ch.codePointAt(0)) % 9973;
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
      style={{ background: colorFor(name) }}
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${className}`}
    >
      {initials(name)}
    </span>
  );
}
