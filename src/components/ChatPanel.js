'use client';
// [Thành viên 2] Khung chat nhóm (SPEC 2.6):
//  - Tải 50 tin gần nhất (getMessages) + nghe tin mới (subscribeMessages, Realtime).
//  - Gõ @ ở bất kỳ đâu → popup chọn thành viên; gửi kèm mention_ids (chỉ người chọn từ popup).
//  - Trả lời tin (reply_to_id), đính kèm file (uploadFile → đường dẫn Storage), tin chỉ có file thì content = tên file.
//  - Lệnh /giaoviec hoặc /task: hiện gợi ý cú pháp; server tự xử lý và bot trả lời qua Realtime.
//  - Enter để gửi, Shift + Enter để xuống dòng.
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { uploadFile, safeFileName } from '@/lib/storage';
import { getMessages, sendMessage, subscribeMessages } from '@/services/chatService';
import ChatBubble from './ChatBubble';
import MentionPopup, { filterMembers } from './MentionPopup';
import { FOCUS_RING } from './fieldStyles';

const MAX_FILE = 10 * 1024 * 1024; // 10MB (SPEC 5.2)
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf,.docx,.zip';
const COMMAND_RE = /^\s*\/(giaoviec|task)\b/i;

function errorMessage(t, err) {
  const code = typeof err === 'string' ? err : err?.code || err?.message || '';
  if (code === 'not_implemented') return t('detail.not_ready');
  const key = 'errors.' + code;
  const text = t(key);
  return text === key ? t('detail.err_generic') : text;
}

// Tìm "@từ-khóa" ngay trước con trỏ. Trả về { start, query } hoặc null.
function findMention(text, caret) {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null; // "@" phải đứng đầu hoặc sau khoảng trắng (tránh email)
  const query = before.slice(at + 1);
  if (query.includes('\n') || query.length > 30) return null;
  return { start: at, query };
}

export default function ChatPanel({ project, myId, onOpenTask, onCreateTaskFrom }) {
  const { t } = useT();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [file, setFile] = useState(null);
  const [mentions, setMentions] = useState([]); // [{ user_id, full_name }] chọn từ popup
  const [popup, setPopup] = useState(null); // { start, query } khi đang gõ @
  const [activeIndex, setActiveIndex] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  const members = project.members;
  const byId = Object.fromEntries(messages.map((m) => [m.id, m]));
  const suggestions = popup ? filterMembers(members, popup.query) : [];

  // Tải tin + nghe tin mới
  useEffect(() => {
    let alive = true;
    getMessages(project.id).then((list) => alive && setMessages(list));
    const unsubscribe = subscribeMessages(project.id, (msg) => {
      setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
    });
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, [project.id]);

  // Có tin mới thì cuộn xuống cuối
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const updatePopup = (value, caret) => {
    const found = findMention(value, caret);
    // Đang gõ có khoảng trắng mà không còn ai khớp → coi như gõ chữ thường, đóng popup
    if (found && found.query.includes(' ') && filterMembers(members, found.query).length === 0) {
      setPopup(null);
      return;
    }
    setPopup(found);
    setActiveIndex(0);
  };

  const handleChange = (e) => {
    setText(e.target.value);
    setError('');
    updatePopup(e.target.value, e.target.selectionStart);
  };

  const selectMember = (member) => {
    if (!popup) return;
    const caret = inputRef.current?.selectionStart ?? text.length;
    const insert = `@${member.full_name} `;
    const next = text.slice(0, popup.start) + insert + text.slice(caret);
    setText(next);
    setMentions((list) => (list.some((m) => m.user_id === member.user_id) ? list : [...list, member]));
    setPopup(null);
    const pos = popup.start + insert.length;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (e) => {
    if (popup && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        selectMember(suggestions[activeIndex]);
        return;
      }
    }
    if (popup && e.key === 'Escape') {
      setPopup(null);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault(); // Enter = gửi, Shift + Enter = xuống dòng
      handleSend();
    }
  };

  const pickFile = (e) => {
    const f = e.target.files?.[0] ?? null;
    e.target.value = ''; // cho phép chọn lại cùng file
    if (f && f.size > MAX_FILE) return setError(t('detail.err_file_size'));
    setFile(f);
    setError('');
  };

  const handleSend = async () => {
    if (sending) return;
    let content = text.trim();
    if (!content && !file) return;
    setSending(true);
    setError('');
    try {
      let attachment_url;
      if (file) {
        try {
          attachment_url = await uploadFile(project.id, file); // đường dẫn Storage (SPEC 5.2)
        } catch {
          throw new Error('upload_failed');
        }
        if (!content) content = safeFileName(file.name); // tin chỉ có file → content = tên file (khớp tên trong đường dẫn Storage)
      }
      // Chỉ giữ người chọn từ popup mà tên vẫn còn trong nội dung
      const mention_ids = mentions.filter((m) => content.includes('@' + m.full_name)).map((m) => m.user_id);

      const msg = await sendMessage({
        project_id: project.id,
        content,
        ...(replyTo ? { reply_to_id: replyTo.id } : {}),
        ...(mention_ids.length ? { mention_ids } : {}),
        ...(attachment_url ? { attachment_url } : {}),
      });
      if (msg?.id) setMessages((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
      setText('');
      setFile(null);
      setReplyTo(null);
      setMentions([]);
    } catch (err) {
      setError(err?.message === 'upload_failed' ? t('detail.upload_error') : errorMessage(t, err));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const startReply = (message) => {
    setReplyTo(message);
    inputRef.current?.focus();
  };

  const isCommand = COMMAND_RE.test(text);

  return (
    <section className="flex h-[70vh] min-h-[420px] flex-col rounded-xl border bg-panel shadow-sm md:h-[calc(100vh-11rem)]">
      <div className="border-b px-4 py-3">
        <h2 className="font-semibold text-fg">{t('workspace.chat')}</h2>
      </div>

      {/* ---- Danh sách tin ---- */}
      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto bg-bg px-4 py-4">
        {messages.length === 0 ? (
          <p className="pt-10 text-center text-sm text-muted">{t('chat.empty')}</p>
        ) : (
          messages.map((m) => (
            <ChatBubble
              key={m.id}
              message={m}
              members={members}
              myId={myId}
              replyTo={m.reply_to_id ? byId[m.reply_to_id] : null}
              onReply={startReply}
              onCreateTask={m.sender ? onCreateTaskFrom : undefined}
              onOpenTask={onOpenTask}
            />
          ))
        )}
      </div>

      {/* ---- Ô nhập ---- */}
      <div className="space-y-2 border-t p-3">
        {replyTo && (
          <div className="flex items-start justify-between gap-2 rounded-lg bg-panel-2 px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-fg-2">
                {t('chat.replying_to', { name: replyTo.sender?.full_name ?? t('chat.bot') })}
              </p>
              <p className="truncate text-muted">{replyTo.content}</p>
            </div>
            <button type="button" onClick={() => setReplyTo(null)} className="text-muted hover:text-fg" aria-label={t('chat.cancel_reply')}>
              ✕
            </button>
          </div>
        )}

        {file && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-panel-2 px-3 py-2 text-xs text-fg-2">
            <span className="truncate">📎 {file.name}</span>
            <button type="button" onClick={() => setFile(null)} className="text-muted hover:text-fg" aria-label={t('detail.cancel')}>
              ✕
            </button>
          </div>
        )}

        {isCommand && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">💡 {t('chat.command_hint')}</p>}
        {error && (
          <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="relative flex items-end gap-2">
          {popup && (
            <MentionPopup members={suggestions} activeIndex={activeIndex} onSelect={selectMember} onHover={setActiveIndex} />
          )}

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title={t('detail.attach_file')}
            aria-label={t('detail.attach_file')}
            className="rounded-lg p-2 text-lg leading-none text-muted hover:bg-hover"
          >
            📎
          </button>
          <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={pickFile} />

          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onClick={(e) => updatePopup(text, e.currentTarget.selectionStart)}
            onBlur={() => setTimeout(() => setPopup(null), 150)}
            placeholder={t('chat.placeholder')}
            className={`max-h-32 min-h-[40px] flex-1 resize-none rounded-lg border bg-panel-2 px-3 py-2 text-sm text-fg ${FOCUS_RING}`}
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={sending || (!text.trim() && !file)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? t('chat.sending') : t('chat.send')}
          </button>
        </div>
      </div>
    </section>
  );
}