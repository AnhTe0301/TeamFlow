'use client';
// [Thành viên 2] Một tin nhắn (bản tạm). Cần làm thêm: thẻ công việc, mở file qua getFileUrl, reply, nút "Tạo công việc".
import { useT } from '@/lib/i18n';

export default function ChatBubble({ message }) {
  const { t, formatDate } = useT();
  const isBot = !message.sender;
  return (
    <div className={`rounded p-2 text-sm ${isBot ? 'bg-indigo-50' : 'bg-white border'}`}>
      <p className="text-xs text-slate-500">
        {isBot ? t('chat.bot') : message.sender.full_name} · {formatDate(message.created_at)}
      </p>
      <p>{message.content}</p>
      {message.linked_task && (
        <p className="mt-1 text-xs text-indigo-700">
          {t('task')}: {message.linked_task.title} ({t('status.' + message.linked_task.status)})
        </p>
      )}
    </div>
  );
}
