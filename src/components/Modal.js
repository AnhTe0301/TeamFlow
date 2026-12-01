'use client';
// [Thành viên 2] Khung cửa sổ nổi (modal) dùng chung: nền mờ, bấm ra ngoài hoặc phím Esc để đóng.
// Trên điện thoại trượt lên từ dưới. Dùng cho Chi tiết công việc, Tạo công việc, Tạo nhóm.
// Vẽ thẳng vào <body> (createPortal) để không bị thanh trên cùng / sidebar / khung chat "nhốt" hoặc che.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@/lib/i18n';
import { IconClose } from './Icons';

export default function Modal({ open, onClose, title, children, size = 'lg' }) {
  const { t } = useT();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [mounted, setMounted] = useState(false); // chỉ vẽ sau khi trang đã chạy trên trình duyệt

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // khóa cuộn trang phía sau
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = oldOverflow;
    };
  }, [open]);

  if (!open || !mounted) return null;

  const width = size === 'md' ? 'sm:max-w-lg' : 'sm:max-w-2xl';

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[92vh] w-full ${width} flex-col rounded-t-2xl border bg-panel shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0 flex-1">{title}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('detail.close')}
            className="-mr-2 rounded-lg p-2 text-muted hover:bg-hover hover:text-fg"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}