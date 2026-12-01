'use client';
// [Thành viên 2] Bảng điều khiển (SPEC 2.8, 8.2):
//  1) Nhóm của tôi: tên nhóm, vai trò, mã mời (bấm để chép), thành viên, nút mở nhóm.
//  2) Bảng điểm đóng góp của nhóm đang chọn: so sánh Tiến độ công việc, Chuyên cần và Điểm tổng
//     (= 0.8 × tiến độ + 0.2 × chuyên cần), xếp hạng theo Điểm tổng. Chưa có việc → "Chưa có việc".
// Mọi thành viên đều xem được bảng điểm của cả nhóm. Số liệu lấy từ statsService (đã làm tròn 1 chữ số).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { getMyProjects } from '@/services/projectService';
import { getStats } from '@/services/statsService';
import { currentUser as demoUser } from '@/data/mockData';
import Avatar from '@/components/Avatar';

export default function DashboardView() {
  const { t } = useT();
  const { user } = useAuth();
  const myId = user?.id ?? demoUser.id; // chưa đăng nhập thật → dữ liệu mẫu, xem với tư cách An
  const [projects, setProjects] = useState(null); // null = đang tải
  const [selectedId, setSelectedId] = useState('');
  const [stats, setStats] = useState(null);

  useEffect(() => {
    getMyProjects().then((list) => {
      setProjects(list);
      if (list[0]) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let alive = true;
    setStats(null);
    getStats(selectedId).then((rows) => alive && setStats(rows));
    return () => {
      alive = false;
    };
  }, [selectedId]);

  if (projects === null) {
    return <p className="py-16 text-center text-sm text-slate-500">{t('dashboard.loading')}</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('nav.dashboard')}</h1>
          <p className="text-sm text-slate-500">{t('dashboard.subtitle')}</p>
        </div>
        <Link href="/login" className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
          ＋ {t('dashboard.add_project')}
        </Link>
      </div>

      {/* ---------- Nhóm của tôi ---------- */}
      <section className="space-y-3">
        <h2 className="font-semibold text-slate-900">{t('dashboard.my_projects')}</h2>
        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-white p-8 text-center">
            <p className="text-sm text-slate-500">{t('dashboard.no_projects')}</p>
            <Link href="/login" className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              {t('dashboard.add_project')} →
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )}
      </section>

      {/* ---------- Bảng điểm ---------- */}
      {projects.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-slate-900">{t('dashboard.scoreboard')}</h2>
            {projects.length > 1 && (
              <label className="flex items-center gap-2 text-sm text-slate-600">
                {t('dashboard.choose_project')}
                <select className="rounded-lg border bg-white px-2 py-1.5 text-sm" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">ℹ️ {t('dashboard.formula')}</p>
          <Scoreboard stats={stats} myId={myId} />
        </section>
      )}
    </div>
  );
}

// ---------------- Thẻ nhóm ----------------
function ProjectCard({ project }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const shown = project.members.slice(0, 5);
  const more = project.members.length - shown.length;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(project.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Trình duyệt chặn clipboard → bỏ qua, người dùng vẫn đọc được mã
    }
  };

  return (
    <div className="flex flex-col rounded-xl border bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <Link href={`/project/${project.id}`} className="font-semibold text-slate-900 hover:text-indigo-700">
          {project.name}
        </Link>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{t('role.' + project.my_role)}</span>
      </div>

      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
        {t('dashboard.invite_code')}:
        <button
          type="button"
          onClick={copyCode}
          title={t('dashboard.copy')}
          className="rounded border border-dashed px-1.5 py-0.5 font-mono font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700"
        >
          {project.invite_code}
        </button>
        {copied && <span className="text-emerald-600">✓ {t('dashboard.copied')}</span>}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {shown.map((m) => (
              <Avatar key={m.user_id} name={m.full_name} url={m.avatar_url} size="md" className="ring-2 ring-white" />
            ))}
          </div>
          <span className="ml-2 text-xs text-slate-500">
            {more > 0 ? `+${more} · ` : ''}
            {t('dashboard.members_count', { n: project.members.length })}
          </span>
        </div>
        <Link href={`/project/${project.id}`} className="text-sm font-semibold text-indigo-600 hover:underline">
          {t('dashboard.open')} →
        </Link>
      </div>
    </div>
  );
}

// ---------------- Bảng điểm ----------------
function Scoreboard({ stats, myId }) {
  const { t, formatPercent } = useT();

  if (stats === null) return <p className="py-8 text-center text-sm text-slate-500">{t('dashboard.loading')}</p>;
  if (stats.length === 0) {
    return <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-slate-500">{t('dashboard.no_stats')}</p>;
  }

  const rows = [...stats].sort((a, b) => b.total_score - a.total_score);

  const taskCell = (s) =>
    s.total === 0 ? (
      <span className="text-sm italic text-slate-400">{t('stats.no_tasks')}</span>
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

  const totalCell = (s) => <Meter value={s.total_score} color="bg-indigo-600" label={formatPercent(s.total_score)} strong />;

  const nameCell = (s, rank) => (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          rank === 1 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
        }`}
      >
        {rank}
      </span>
      <Avatar name={s.full_name} url={s.avatar_url} size="md" />
      <span className="min-w-0 truncate font-medium text-slate-900">
        {s.full_name}
        {s.user_id === myId && <span className="ml-1 text-xs font-normal text-indigo-600">{t('dashboard.you')}</span>}
      </span>
    </div>
  );

  return (
    <>
      {/* Máy tính: dạng bảng */}
      <div className="hidden overflow-hidden rounded-xl border bg-white shadow-sm md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">{t('dashboard.member_col')}</th>
              <th className="px-4 py-3 font-semibold">{t('stats.task_progress')} · 80%</th>
              <th className="px-4 py-3 font-semibold">{t('stats.attendance')} · 20%</th>
              <th className="px-4 py-3 font-semibold">{t('stats.total_score')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s.user_id} className={`border-t ${s.user_id === myId ? 'bg-indigo-50/50' : ''}`}>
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
          <div key={s.user_id} className={`space-y-3 rounded-xl border p-4 shadow-sm ${s.user_id === myId ? 'bg-indigo-50/50' : 'bg-white'}`}>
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
        <span className={strong ? 'text-base font-bold text-slate-900' : 'font-semibold text-slate-800'}>{label}</span>
        {sub && <span className="text-xs text-slate-400">{sub}</span>}
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function MobileRow({ label, children }) {
  return (
    <div>
      <p className="mb-1 text-xs text-slate-500">{label}</p>
      {children}
    </div>
  );
}