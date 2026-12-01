'use client';
// [Thành viên 2] Một tin nhắn trong khung chat (SPEC 2.6):
//  - Tin của mình nằm bên phải, tin người khác bên trái, tin Bot ở giữa.
//  - Trích tin được trả lời (reply_to_id), tô màu @Tên thành viên.
//  - File đính kèm mở qua link tạm 1 giờ (getFileUrl, SPEC 5.2).
//  - Thẻ công việc nhúng (linked_task): bấm để mở Chi tiết công việc.
//  - Nút "Trả lời" và "Tạo công việc" hiện khi rê chuột (điện thoại: luôn hiện).
import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { getFileUrl } from '@/lib/storage';
import Avatar from './Avatar';
import { StatusPill } from './TaskCard';
import { fileNameFromPath } from './TaskTimeline';

// Tô đậm các đoạn "@Tên" trùng tên thành viên trong nhóm
function renderContent(content, members) {
  const names = members.map((m) => m.full_name).sort((a, b) => b.length - a.length);
  if (names.length === 0) return content;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = content.split(new RegExp(`(@(?:${escaped.join('|')}))`, 'g'));
  return parts.map((part, i) =>
    part.startsWith('@') && names.includes(part.slice(1)) ? (
      <span key={i} className="rounded bg-accent-soft px-0.5 font-medium text-accent">
        {part}
      </span>
    ) : (
      part
    )
  );
}

function FileLink({ path }) {
  const { t } = useT();
  const [error, setError] = useState(false);
  const open = async () => {
    setError(false);
    try {
      window.open(await getFileUrl(path), '_blank', 'noopener,noreferrer');
    } catch {
      setError(true);
    }
  };
  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={open}
        className="inline-flex max-w-full items-center gap-2 rounded-lg border bg-panel px-3 py-2 text-left text-sm text-fg-2 hover:border-accent"
      >
        <span>📎</span>
        <span className="truncate font-medium">{fileNameFromPath(path)}</span>
      </button>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{t('detail.file_error')}</p>}
    </div>
  );
}

function LinkedTaskCard({ task, onOpen }) {
  const { t, formatDate } = useT();
  return (
    <button
      type="button"
      onClick={() => onOpen?.(task.id)}
      className="mt-2 block w-full rounded-lg border border-accent bg-panel p-3 text-left transition hover:border-accent hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-fg">{task.title}</span>
        <StatusPill status={task.status} />
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>
          {t('workspace.deadline')}: {formatDate(task.deadline)}
        </span>
        <span className="font-medium text-accent">{t('chat.open_task')} →</span>
      </div>
    </button>
  );
}

export default function ChatBubble({ message, members = [], myId, replyTo, onReply, onCreateTask, onOpenTask }) {
  const { t, formatDate } = useT();
  const isBot = !message.sender;
  const isMine = !isBot && message.sender.id === myId;

  // ----- Tin Bot: ở giữa, nền xanh nhạt -----
  if (isBot) {
    return (
      <div className="mx-auto w-full max-w-md rounded-xl bg-accent-soft px-4 py-3 text-sm">
        <p className="text-xs text-accent">
          🤖 {t('chat.bot')} · {formatDate(message.created_at)}
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-fg">{message.content}</p>
        {message.linked_task && <LinkedTaskCard task={message.linked_task} onOpen={onOpenTask} />}
      </div>
    );
  }

  // Tin chỉ có file thì content = tên file (SPEC 2.6 mục 5) → không lặp lại tên file 2 lần
  const onlyFile = message.attachment_url && message.content === fileNameFromPath(message.attachment_url);

  return (
    <div className={`group flex gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
      {!isMine && <Avatar name={message.sender.full_name} url={message.sender.avatar_url} size="md" className="mt-5" />}
      <div className={`flex min-w-0 max-w-[85%] flex-col ${isMine ? 'items-end' : 'items-start'}`}>
        <p className="mb-0.5 px-1 text-xs text-muted">
          {isMine ? t('chat.you') : message.sender.full_name} · {formatDate(message.created_at)}
        </p>

        <div className={`rounded-2xl px-3.5 py-2 text-sm ${isMine ? 'rounded-tr-sm bg-accent text-white' : 'rounded-tl-sm border bg-panel text-fg'}`}>
          {message.reply_to_id && (
            <div className={`mb-1.5 border-l-2 pl-2 text-xs ${isMine ? 'border-white/40 text-white/80' : 'border-line text-muted'}`}>
              {replyTo ? (
                <>
                  <span className="font-semibold">{replyTo.sender?.full_name ?? t('chat.bot')}</span>
                  <span className="line-clamp-2">{replyTo.content}</span>
                </>
              ) : (
                <span className="italic">{t('chat.missing_original')}</span>
              )}
            </div>
          )}
          {!onlyFile && (
            <p className={`whitespace-pre-wrap break-words ${isMine ? '[&_span]:bg-white/20 [&_span]:text-white' : ''}`}>
              {renderContent(message.content, members)}
            </p>
          )}
        </div>

        {message.attachment_url && <FileLink path={message.attachment_url} />}
        {message.linked_task && <LinkedTaskCard task={message.linked_task} onOpen={onOpenTask} />}

        <div className="mt-0.5 flex gap-3 px-1 text-xs text-muted opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
          <button type="button" onClick={() => onReply?.(message)} className="hover:text-accent">
            ↩ {t('chat.reply')}
          </button>
          {onCreateTask && (
            <button type="button" onClick={() => onCreateTask(message)} className="hover:text-accent">
              ＋ {t('action.create_task')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}