// [Thành viên 3] Điểm đóng góp — SPEC 2.8.
//   task_percent       = việc 'done' / tổng việc được giao × 100   (tổng = 0 → 0, UI hiện "Chưa có việc")
//   attendance_percent = tuần có mặt / tổng số tuần × 100           (có mặt = tổng interaction_score trong tuần ≥ 5)
//   total_score        = 0.8 × task_percent + 0.2 × attendance_percent
// Tuần tính từ thứ Hai 00:00 giờ VN (weekStartVN), bắt đầu từ tuần chứa projects.created_at.
// Tổng số tuần = số tuần đã kết thúc + 1 nếu tuần hiện tại đã đạt "có mặt".
// Làm tròn 1 chữ số thập phân ở bước cuối.
import { stats as mockStats } from '../data/mockData.js';
import { weekStartVN } from '../lib/time.js';
import { supabase, liveSession, unwrap, fetchAll } from './apiClient.js';

export const PRESENT_THRESHOLD = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const round1 = (x) => Math.round(x * 10) / 10;

// Số tuần giữa 2 ngày thứ Hai dạng 'YYYY-MM-DD'.
function weeksBetween(fromMonday, toMonday) {
  return Math.round((Date.parse(`${toMonday}T00:00:00Z`) - Date.parse(`${fromMonday}T00:00:00Z`)) / (7 * DAY_MS));
}

/**
 * Hàm THUẦN tính stats (có test).
 * @param {object} p
 * @param {Array} p.members   [{ user_id, full_name, avatar_url }]
 * @param {Array} p.tasks     [{ assignee_id, status }]
 * @param {Array} p.messages  [{ sender_id, interaction_score, created_at }]
 * @param {string} p.projectCreatedAt
 * @param {Date}   [p.now]
 */
export function computeStats({ members, tasks, messages, projectCreatedAt, now = new Date() }) {
  const firstWeek = weekStartVN(projectCreatedAt);
  const currentWeek = weekStartVN(new Date(now).toISOString());
  const endedWeeks = Math.max(0, weeksBetween(firstWeek, currentWeek)); // tuần đã kết thúc

  // Tổng điểm theo người theo tuần: { user_id: { 'YYYY-MM-DD': điểm } }
  const weekly = {};
  for (const m of messages) {
    if (!m.sender_id || !(m.interaction_score > 0)) continue;
    const week = weekStartVN(m.created_at);
    if (week < firstWeek || week > currentWeek) continue;
    const perUser = (weekly[m.sender_id] ??= {});
    perUser[week] = (perUser[week] ?? 0) + m.interaction_score;
  }

  return members
    .map((member) => {
      const mine = tasks.filter((t) => t.assignee_id === member.user_id);
      const total = mine.length;
      const done = mine.filter((t) => t.status === 'done').length;
      const taskPercent = total === 0 ? 0 : (done / total) * 100;

      const weeks = weekly[member.user_id] ?? {};
      let presentEnded = 0;
      for (const [week, score] of Object.entries(weeks)) {
        if (week < currentWeek && score >= PRESENT_THRESHOLD) presentEnded += 1;
      }
      const presentNow = (weeks[currentWeek] ?? 0) >= PRESENT_THRESHOLD;
      const presentWeeks = presentEnded + (presentNow ? 1 : 0);
      const totalWeeks = endedWeeks + (presentNow ? 1 : 0);
      const attendancePercent = totalWeeks === 0 ? 0 : (presentWeeks / totalWeeks) * 100;

      return {
        user_id: member.user_id,
        full_name: member.full_name,
        avatar_url: member.avatar_url ?? null,
        done,
        total,
        task_percent: round1(taskPercent),
        present_weeks: presentWeeks,
        total_weeks: totalWeeks,
        attendance_percent: round1(attendancePercent),
        total_score: round1(0.8 * taskPercent + 0.2 * attendancePercent),
      };
    })
    .sort((a, b) => (b.total_score - a.total_score) || a.full_name.localeCompare(b.full_name, 'vi'));
}

export async function getStats(projectId) {
  const session = await liveSession();
  if (!session) return mockStats;

  const project = unwrap(await supabase
    .from('projects').select('id, created_at').eq('id', projectId).maybeSingle());
  if (!project) return [];

  const memberRows = unwrap(await supabase
    .from('project_members').select('user_id, users(full_name, avatar_url)').eq('project_id', projectId));
  const tasks = await fetchAll(() =>
    supabase.from('tasks').select('id, assignee_id, status').eq('project_id', projectId).order('id'));
  const messages = await fetchAll(() =>
    supabase.from('messages').select('id, sender_id, interaction_score, created_at')
      .eq('project_id', projectId).gt('interaction_score', 0).order('id'));

  return computeStats({
    members: memberRows.map((m) => ({
      user_id: m.user_id, full_name: m.users?.full_name ?? '', avatar_url: m.users?.avatar_url ?? null,
    })),
    tasks,
    messages,
    projectCreatedAt: project.created_at,
  });
}
