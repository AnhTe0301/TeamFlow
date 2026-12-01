'use client';
// [Thành viên 2] Trang chủ (bản mẫu giao diện, route /dashboard):
//  - Lời chào theo buổi (giờ VN), 3 ô số liệu: việc bạn đang làm / việc chờ bạn duyệt / việc quá hạn.
//  - Việc của bạn + việc chờ bạn duyệt ở MỌI nhóm, xếp theo ngày hạn (Quá hạn, Hôm nay, Ngày mai, Thứ năm 03/12...).
//  - Hoạt động gần đây: ai cập nhật / gửi duyệt / duyệt / yêu cầu sửa, lúc nào.
//  - "Xem thử: Đã có việc / Mới bắt đầu" (chỉ khi chạy dữ liệu mẫu) để xem trang khi còn trống.
// Bảng điểm đóng góp chuyển vào trang nhóm (tab "Bảng điểm").
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { todayVN } from '@/lib/time';
import { useAppData } from '@/components/AppData';
import TaskCard, { ProjectDot, deadlineTag } from '@/components/TaskCard';
import TaskDetailModal, { getTaskActions } from '@/components/TaskDetailModal';
import Avatar, { givenName } from '@/components/Avatar';
import Modal from '@/components/Modal';
import { CreateProjectForm } from '@/components/Sidebar';

const VN_OFFSET = 7 * 60 * 60 * 1000;
const ymdVN = (iso) => new Date(new Date(iso).getTime() + VN_OFFSET).toISOString().slice(0, 10);
const hmVN = (iso) => new Date(new Date(iso).getTime() + VN_OFFSET).toISOString().slice(11, 16);
const dayDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000); // 'YYYY-MM-DD'
const ddmm = (ymd) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;

export default function DashboardView() {
  const { t, lang } = useT();
  const app = useAppData();
  const { loading, projects, projectById, tasks, myId, me, isDemo, colorOf, roleIn, upsertTask } = app;
  const [preview, setPreview] = useState('full'); // 'full' | 'empty' (chỉ dữ liệu mẫu)
  const [openTaskId, setOpenTaskId] = useState(null);

  const today = todayVN();

  // ---- Việc của tôi + việc chờ tôi duyệt ----
  const { items, doingCount, reviewCount, overdueCount } = useMemo(() => {
    const out = [];
    for (const task of tasks) {
      const project = projectById[task.project_id];
      if (!project) continue;
      const can = getTaskActions(task, project, myId, roleIn(task.project_id));
      if (task.assignee_id === myId && task.status !== 'done') out.push({ task, kind: 'mine' });
      else if (can.review) out.push({ task, kind: 'review' });
    }
    out.sort((a, b) => a.task.deadline.localeCompare(b.task.deadline));
    return {
      items: out,
      doingCount: out.filter((x) => x.kind === 'mine').length,
      reviewCount: out.filter((x) => x.kind === 'review').length,
      overdueCount: out.filter((x) => x.kind === 'mine' && !x.task.submitted_at && deadlineTag(x.task)?.type === 'overdue').length,
    };
  }, [tasks, projectById, myId, roleIn]);

  // ---- Nhóm theo ngày hạn ----
  const groups = useMemo(() => {
    const map = new Map();
    for (const it of items) {
      const day = ymdVN(it.task.deadline);
      const key = day < today ? 'overdue' : day;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(it);
    }
    return [...map.entries()];
  }, [items, today]);

  const dayLabel = (key) => {
    if (key === 'overdue') return { title: t('deadline.overdue'), sub: '' };
    const diff = dayDiff(key, today);
    if (diff === 0) return { title: t('home.today'), sub: ddmm(key) };
    if (diff === 1) return { title: t('home.tomorrow'), sub: ddmm(key) };
    const weekday = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'vi-VN', { weekday: 'long', timeZone: 'UTC' }).format(new Date(key));
    return { title: weekday.charAt(0).toUpperCase() + weekday.slice(1), sub: ddmm(key) };
  };

  // ---- Hoạt động gần đây ----
  const activity = useMemo(
    () =>
      tasks
        .flatMap((task) => (task.updates ?? []).map((u) => ({ ...u, task })))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 6),
    [tasks]
  );

  const timeLabel = (iso) => {
    const diff = dayDiff(today, ymdVN(iso));
    const day = diff === 0 ? t('home.today') : diff === 1 ? t('home.yesterday') : ddmm(ymdVN(iso));
    return `${day} · ${hmVN(iso)}`;
  };

  // ---- Lời chào theo giờ VN ----
  const hour = Number(hmVN(new Date().toISOString()).slice(0, 2));
  const greetKey = hour < 11 ? 'home.greet_morning' : hour < 13 ? 'home.greet_noon' : hour < 18 ? 'home.greet_afternoon' : 'home.greet_evening';
  const name = givenName(me?.full_name ?? '');

  if (loading) return <p className="py-16 text-center text-sm text-muted">{t('dashboard.loading')}</p>;

  const showEmpty = projects.length === 0 || (isDemo && preview === 'empty');
  const openItem = items.find((x) => x.task.id === openTaskId) ?? null;
  const openTask = openItem?.task ?? tasks.find((x) => x.id === openTaskId) ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-fg">{t(greetKey, { name: name || '' }).replace(/,\s*!/, '!')}</h1>
        {isDemo && (
          <div className="flex items-center gap-2 text-sm text-muted">
            {t('home.preview')}
            {['full', 'empty'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPreview(v)}
                aria-pressed={preview === v}
                className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                  preview === v ? 'border-accent bg-accent-soft text-fg' : 'text-fg-2 hover:bg-hover'
                }`}
              >
                {t(v === 'full' ? 'home.preview_full' : 'home.preview_empty')}
              </button>
            ))}
          </div>
        )}
      </div>

      {showEmpty ? (
        <EmptyHome />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <StatCard value={doingCount} label={t('home.stat_doing')} />
              <StatCard value={reviewCount} label={t('home.stat_review')} />
              <StatCard value={overdueCount} label={t('home.stat_overdue')} danger={overdueCount > 0} />
            </div>

            {groups.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-panel p-10 text-center">
                <p className="text-3xl">🎉</p>
                <p className="mt-2 font-medium text-fg">{t('home.all_clear')}</p>
                <p className="mt-1 text-sm text-muted">{t('home.all_clear_hint')}</p>
              </div>
            ) : (
              groups.map(([key, list]) => {
                const label = dayLabel(key);
                return (
                  <section key={key} className="space-y-2.5">
                    <h2 className="flex items-baseline gap-2">
                      <span className={`font-semibold ${key === 'overdue' ? 'text-red-600 dark:text-red-400' : 'text-fg'}`}>{label.title}</span>
                      {label.sub && <span className="text-sm text-muted">{label.sub}</span>}
                    </h2>
                    <div className="divide-y overflow-hidden rounded-xl border bg-panel">
                      {list.map(({ task, kind }) => {
                        const submitter = [...(task.updates ?? [])].reverse().find((u) => u.action_type === 'submit')?.user?.full_name ?? task.assignee.full_name;
                        return (
                          <TaskCard
                            key={task.id}
                            task={task}
                            onClick={() => setOpenTaskId(task.id)}
                            tags={[kind === 'mine' ? { label: t('home.tag_mine'), tone: 'neutral' } : { label: t('home.tag_review'), tone: 'accent' }]}
                            subtitle={
                              <>
                                <ProjectDot color={colorOf(task.project_id)} />
                                <span className="truncate">{projectById[task.project_id]?.name}</span>
                                <span aria-hidden="true">·</span>
                                <span>{kind === 'mine' ? t('home.you_do') : t('home.sent_by', { name: givenName(submitter) })}</span>
                              </>
                            }
                          />
                        );
                      })}
                    </div>
                  </section>
                );
              })
            )}
            {groups.length > 0 && <p className="pt-2 text-center text-sm text-muted">{t('home.no_more')}</p>}
          </div>

          <aside className="h-fit rounded-xl border bg-panel p-5 xl:sticky xl:top-20">
            <h2 className="mb-4 font-semibold text-fg">{t('home.activity')}</h2>
            {activity.length === 0 ? (
              <p className="text-sm text-muted">{t('detail.no_updates')}</p>
            ) : (
              <ul className="space-y-4">
                {activity.map((a) => {
                  const isMe = a.user?.id === myId;
                  const who = a.user ? (isMe ? t('chat.you') : givenName(a.user.full_name)) : t('detail.system');
                  return (
                    <li key={a.id}>
                      <button type="button" onClick={() => setOpenTaskId(a.task.id)} className="flex w-full gap-3 text-left">
                        {a.user ? (
                          <Avatar name={a.user.full_name} size="sm" className="mt-0.5" />
                        ) : (
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-panel-2 text-xs">⚙️</span>
                        )}
                        <span className="min-w-0 text-sm leading-snug">
                          <span className="font-semibold text-fg">{who}</span>{' '}
                          <span className="text-fg-2">{t('activity.' + a.action_type)}</span>{' '}
                          <span className="text-fg hover:underline">{a.task.title}</span>
                          <span className="mt-0.5 block text-xs text-muted">{timeLabel(a.created_at)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </div>
      )}

      {openTask && projectById[openTask.project_id] && (
        <TaskDetailModal
          task={openTask}
          project={projectById[openTask.project_id]}
          myId={myId}
          myRole={roleIn(openTask.project_id)}
          onClose={() => setOpenTaskId(null)}
          onTaskChange={upsertTask}
        />
      )}
    </div>
  );
}

function StatCard({ value, label, danger = false }) {
  return (
    <div className="rounded-xl border bg-panel px-4 py-4 sm:px-5">
      <p className={`text-2xl font-bold sm:text-3xl ${danger ? 'text-red-600 dark:text-red-400' : 'text-fg'}`}>{value}</p>
      <p className="mt-1 text-xs text-muted sm:text-sm">{label}</p>
    </div>
  );
}

// Trang chủ khi chưa có nhóm nào ("Mới bắt đầu")
function EmptyHome() {
  const { t } = useT();
  const router = useRouter();
  const { reload } = useAppData();
  const [creating, setCreating] = useState(false);
  const steps = [
    { n: 1, title: t('home.step1_title'), text: t('home.step1_text') },
    { n: 2, title: t('home.step2_title'), text: t('home.step2_text') },
    { n: 3, title: t('home.step3_title'), text: t('home.step3_text') },
  ];
  return (
    <div className="rounded-2xl border bg-panel p-6 sm:p-10">
      <p className="text-4xl">👋</p>
      <h2 className="mt-3 text-xl font-semibold text-fg">{t('home.empty_title')}</h2>
      <p className="mt-1 max-w-xl text-sm text-muted">{t('home.empty_text')}</p>
      <ol className="mt-6 grid gap-3 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="rounded-xl border bg-panel-2 p-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{s.n}</span>
            <p className="mt-3 font-medium text-fg">{s.title}</p>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => setCreating(true)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
          {t('login.create_project')}
        </button>
        <p className="self-center text-sm text-muted">{t('home.empty_join_hint')}</p>
      </div>
      <Modal open={creating} onClose={() => setCreating(false)} size="md" title={<h2 className="text-lg font-semibold text-fg">{t('login.create_project')}</h2>}>
        <CreateProjectForm
          onDone={(project) => {
            setCreating(false);
            reload();
            router.push(`/project/${project.id}`);
          }}
        />
      </Modal>
    </div>
  );
}
