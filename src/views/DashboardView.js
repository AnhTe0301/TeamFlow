'use client';
// [Thành viên 2] Bảng điều khiển (bản tạm): danh sách nhóm + bảng điểm.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { getMyProjects } from '@/services/projectService';
import { getStats } from '@/services/statsService';

export default function DashboardView() {
  const { t, formatPercent } = useT();
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState([]);

  useEffect(() => {
    getMyProjects().then((list) => {
      setProjects(list);
      if (list[0]) getStats(list[0].id).then(setStats);
    });
  }, []);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="mb-3 text-xl font-bold">{t('dashboard.my_projects')}</h1>
        <div className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <Link key={p.id} href={`/project/${p.id}`} className="rounded border bg-white p-4 hover:border-indigo-400">
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-slate-600">
                {t('role.' + p.my_role)} · {t('dashboard.invite_code')}: {p.invite_code} · {t('dashboard.member')}: {p.members.length}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="overflow-x-auto">
        <table className="w-full rounded border bg-white text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="p-2"></th>
              <th className="p-2">{t('stats.task_progress')}</th>
              <th className="p-2">{t('stats.attendance')}</th>
              <th className="p-2">{t('stats.total_score')}</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.user_id} className="border-t">
                <td className="p-2">{s.full_name}</td>
                <td className="p-2">{s.total === 0 ? t('stats.no_tasks') : `${formatPercent(s.task_percent)} (${s.done}/${s.total})`}</td>
                <td className="p-2">{formatPercent(s.attendance_percent)} ({s.present_weeks}/{s.total_weeks})</td>
                <td className="p-2 font-semibold">{formatPercent(s.total_score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-slate-500">{t('placeholder.note')}</p>
    </div>
  );
}
