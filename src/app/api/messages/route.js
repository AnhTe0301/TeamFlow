// [Thành viên 3] POST /api/messages — gửi tin nhắn (SPEC 2.6, 2.7, 4.2)
//
// Body: { project_id, content, reply_to_id?, mention_ids?, attachment_url? }  →  201 + message (shape SPEC 6)
//
// 1. Chuẩn hóa nội dung, kiểm tra file (chỉ đường dẫn Storage của đúng nhóm), lọc mention_ids theo nhóm,
//    kiểm tra reply_to_id cùng nhóm.
// 2. Lưu tin với interaction_score = 0 để lấy created_at của Database, rồi chấm điểm (2.7) theo mốc đó.
// 3. Nếu là lệnh /giaoviec hoặc /task: tạo công việc, hoặc bot trả lời hướng dẫn / lỗi (2.6).
//    Tin bot đến client qua Realtime, không nằm trong kết quả trả về.
import { withApi, requireUser, requireMember, readJson, getAdmin, ApiError } from '../_lib/auth.js';
import {
  normalizeContent, parseTaskCommand, isValidAttachmentUrl, computeHasAttachment, computeInteractionScore,
} from '../_lib/scoring.js';
import { createTask, loadProjectOwner, postBotMessage, botText } from '../_lib/tasks.js';

function isUuidError(error) {
  return error?.code === '22P02';
}

// Lọc mention_ids: chỉ giữ id là thành viên nhóm, bỏ trùng.
async function filterMentions(admin, projectId, mentionIds) {
  if (mentionIds === undefined || mentionIds === null) return [];
  if (!Array.isArray(mentionIds) || mentionIds.some((id) => typeof id !== 'string')) {
    throw new ApiError('invalid_input', 400);
  }
  const ids = [...new Set(mentionIds)];
  if (ids.length === 0) return [];
  const { data, error } = await admin
    .from('project_members').select('user_id').eq('project_id', projectId).in('user_id', ids);
  if (error) {
    if (isUuidError(error)) return []; // id sai dạng → coi như không thuộc nhóm
    throw error;
  }
  const valid = new Set(data.map((m) => m.user_id));
  return ids.filter((id) => valid.has(id));
}

// reply_to_id phải là tin trong cùng nhóm. Trả về sender_id của tin đó (null nếu là bot) hoặc null nếu không reply.
async function checkReply(admin, projectId, replyToId) {
  if (replyToId === undefined || replyToId === null) return { replyToId: null, replyToSenderId: null };
  if (typeof replyToId !== 'string') throw new ApiError('invalid_input', 400);
  const { data, error } = await admin
    .from('messages').select('id, project_id, sender_id').eq('id', replyToId).maybeSingle();
  if (error) {
    if (isUuidError(error)) throw new ApiError('invalid_input', 400);
    throw error;
  }
  if (!data || data.project_id !== projectId) throw new ApiError('invalid_input', 400);
  return { replyToId: data.id, replyToSenderId: data.sender_id };
}

// Tin gần nhất của người gửi trong nhóm (tất cả / chỉ tin hợp lệ có điểm > 0).
async function lastMessageOf(admin, projectId, senderId, { validOnly = false } = {}) {
  let q = admin
    .from('messages').select('content, created_at, interaction_score')
    .eq('project_id', projectId).eq('sender_id', senderId);
  if (validOnly) q = q.gt('interaction_score', 0);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data[0] ?? null;
}

export const POST = withApi(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  if (typeof body.project_id !== 'string') throw new ApiError('invalid_input', 400);

  const myRole = await requireMember(body.project_id, user.id);
  const projectId = body.project_id;
  const admin = getAdmin();

  // ---- 1. Kiểm tra dữ liệu ----
  if (typeof body.content !== 'string') throw new ApiError('invalid_input', 400);
  const content = normalizeContent(body.content);
  if (!content) throw new ApiError('invalid_input', 400);

  const attachmentUrl = body.attachment_url || null;
  if (!isValidAttachmentUrl(attachmentUrl, projectId, { allowExternal: false })) {
    throw new ApiError('invalid_input', 400);
  }

  const mentionIds = await filterMentions(admin, projectId, body.mention_ids);
  const { replyToId, replyToSenderId } = await checkReply(admin, projectId, body.reply_to_id);
  const hasAttachment = computeHasAttachment({ attachmentUrl, content });

  // Đọc lịch sử TRƯỚC khi lưu tin mới
  const previous = await lastMessageOf(admin, projectId, user.id);
  const lastValid = await lastMessageOf(admin, projectId, user.id, { validOnly: true });

  // ---- 2. Lưu tin (điểm 0), lấy created_at của Database, rồi chấm điểm ----
  const { data: saved, error: insErr } = await admin
    .from('messages')
    .insert({
      project_id: projectId,
      sender_id: user.id,
      content,
      reply_to_id: replyToId,
      linked_task_id: null,
      attachment_url: attachmentUrl,
      has_attachment: hasAttachment,
      interaction_score: 0,
    })
    .select('*')
    .single();
  if (insErr) throw insErr;

  const score = computeInteractionScore({
    senderId: user.id,
    content,
    mentionIds,
    replyToSenderId,
    hasAttachment,
    createdAt: saved.created_at,
    lastValidAt: lastValid?.created_at ?? null,
    previousContent: previous?.content ?? null,
  });

  let message = saved;
  if (score > 0) {
    const { data: scored, error: upErr } = await admin
      .from('messages').update({ interaction_score: score }).eq('id', saved.id).select('*').single();
    if (upErr) throw upErr;
    message = scored;
  }

  // ---- 3. Lệnh giao việc ----
  const command = parseTaskCommand(content, mentionIds);
  if (command) {
    if (!command.ok) {
      const key = command.error === 'command_syntax' ? 'bot.command_syntax' : `errors.${command.error}`;
      await postBotMessage(admin, projectId, botText(key));
    } else {
      try {
        const project = await loadProjectOwner(admin, projectId);
        // createTask tự gửi tin bot "📌 Việc mới cho ..."
        await createTask(admin, {
          project,
          actorId: user.id,
          actorRole: myRole,
          title: command.title,
          description: null,
          assigneeId: command.assigneeId,
          reviewerId: null, // lệnh trong chat luôn để null (2.4)
          date: command.date,
        });
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        await postBotMessage(admin, projectId, botText(`errors.${err.code}`));
      }
    }
  }

  // ---- Trả về đúng shape message (SPEC 6) ----
  const { data: sender } = await admin
    .from('users').select('id, full_name, avatar_url').eq('id', user.id).maybeSingle();

  return Response.json({
    ...message,
    sender: sender ? { id: sender.id, full_name: sender.full_name, avatar_url: sender.avatar_url ?? null } : null,
    linked_task: null,
  }, { status: 201 });
});
