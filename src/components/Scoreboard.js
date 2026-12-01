'use client';
// [Thành viên 2] Bảng điểm đóng góp của một nhóm (SPEC 2.8), nằm ở tab "Bảng điểm" trong trang nhóm:
//  so sánh Tiến độ công việc (80%), Chuyên cần (20%) và Điểm tổng, xếp hạng theo Điểm tổng.
//  Chưa được giao việc → "Chưa có việc". Số liệu lấy từ statsService (đã làm tròn 1 chữ số).
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { getStats } from '@/services/statsService';
import Avatar from './Avatar';

export default function Scoreboard({ projectId, myId }) {
  const { t } = useT();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let alive = true;
    setStats(null);
    getStats(projectId)
      .then((rows) => alive && setStats(rows ?? []))
      .catch(() => alive && setStats([]));
    return () => {
      alive = false;
    };
  }, [projectId]);

  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-xs text-fg-2">ℹ️ {t('dashboard.formula')}</p>
      <ScoreTable stats={stats} myId={myId} />
    </div>
  );
}

// ---------------- Bảng điểm ----------------
function ScoreTable({ stats, myId }) {
  const { t, formatPercent } = useT();

  if (stats === null) return <p className="py-8 text-center text-sm text-muted">{t('dashboard.loading')}</p>;
  if (stats.length === 0) {
    return <p className="rounded-xl border border-dashed bg-panel p-8 text-center text-sm text-muted">{t('dashboard.no_stats')}</p>;
  }

  const rows = [...stats].sort((a, b) => b.total_score - a.total_score);

  const taskCell = (s) =>
    s.total === 0 ? (
      <span className="text-sm italic text-muted">{t('stats.no_tasks')}</span>
    ) : (
      <Meter value={s.task_percent} color="bg-sky-500" label={formatPercent(s.task_percent)} sub={t('dashboard.tasks_done', { done: s.done, total: s.total })} />
    );

  const attendanceCell = (s) => (
    <Meter
      value={s.attendance_percent}
      color="bg-amber-500"
      label={formatPercent(s.attendance_percent)}
      sub={t('dashboard.weeks_present', { present: s.present_weeks, total: s.total_weeks })}
    />
  );

  const totalCell = (s) => <Meter value={s.total_score} color="bg-accent" label={formatPercent(s.total_score)} strong />;

  const nameCell = (s, rank) => (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          rank === 1 ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200' : 'bg-panel-2 text-fg-2'
        }`}
      >
        {rank}
      </span>
      <Avatar name={s.full_name} url={s.avatar_url} size="md" />
      <span className="min-w-0 truncate font-medium text-fg">
        {s.full_name}
        {s.user_id === myId && <span className="ml-1 text-xs font-normal text-accent">{t('dashboard.you')}</span>}
      </span>
    </div>
  );

  return (
    <>
      {/* Máy tính: dạng bảng */}
      <div className="hidden overflow-hidden rounded-xl border bg-panel md:block">
        <table className="w-full text-sm">
          <thead className="bg-panel-2 text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('dashboard.member_col')}</th>
              <th className="px-4 py-3 font-semibold">{t('stats.task_progress')} · 80%</th>
              <th className="px-4 py-3 font-semibold">{t('stats.attendance')} · 20%</th>
              <th className="px-4 py-3 font-semibold">{t('stats.total_score')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s.user_id} className={`border-t ${s.user_id === myId ? 'bg-accent-soft/50' : ''}`}>
                <td className="px-4 py-3">{nameCell(s, i + 1)}</td>
                <td className="w-1/4 px-4 py-3">{taskCell(s)}</td>
                <td className="w-1/4 px-4 py-3">{attendanceCell(s)}</td>
                <td className="w-1/5 px-4 py-3">{totalCell(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Điện thoại: mỗi người một thẻ */}
      <div className="space-y-3 md:hidden">
        {rows.map((s, i) => (
          <div key={s.user_id} className={`space-y-3 rounded-xl border p-4 ${s.user_id === myId ? 'bg-accent-soft/50' : 'bg-panel'}`}>
            {nameCell(s, i + 1)}
            <MobileRow label={`${t('stats.task_progress')} · 80%`}>{taskCell(s)}</MobileRow>
            <MobileRow label={`${t('stats.attendance')} · 20%`}>{attendanceCell(s)}</MobileRow>
            <MobileRow label={t('stats.total_score')}>{totalCell(s)}</MobileRow>
          </div>
        ))}
      </div>
    </>
  );
}

// Thanh phần trăm + con số
function Meter({ value, color, label, sub, strong = false }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className={strong ? 'text-base font-bold text-fg' : 'font-semibold text-fg'}>{label}</span>
        {sub && <span className="text-xs text-muted">{sub}</span>}
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-hover">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function MobileRow({ label, children }) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{label}</p>
      {children}
    </div>
  );
}