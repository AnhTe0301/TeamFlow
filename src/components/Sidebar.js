'use client';
// [Thành viên 2] Thanh bên trái (bản mẫu): Trang chủ, Nhóm của tôi (chấm màu + số thành viên, nút ＋ tạo nhóm),
// khung "Có mã mời từ trưởng nhóm?" để vào nhóm ngay. Trên điện thoại, sidebar trượt ra từ nút ☰.
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { createProject, joinProject } from '@/services/projectService';
import { useAppData } from './AppData';
import { ProjectDot } from './TaskCard';
import Modal from './Modal';
import { errorText } from './errorText';
import { IconHome, IconPlus } from './Icons';

const INVITE_RE = /^TF-\d{4}$/;

export default function Sidebar({ onNavigate }) {
  const { t } = useT();
  const pathname = usePathname();
  const router = useRouter();
  const { projects, colorOf, reload, loading } = useAppData();
  const [creating, setCreating] = useState(false);

  const navClass = (active) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      active ? 'bg-hover text-fg' : 'text-fg-2 hover:bg-hover hover:text-fg'
    }`;

  const afterJoin = (project) => {
    reload();
    onNavigate?.();
    router.push(`/project/${project.id}`);
  };

  return (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto p-3">
      <Link href="/dashboard" onClick={onNavigate} className={navClass(pathname === '/dashboard')}>
        <IconHome className="h-[18px] w-[18px]" />
        {t('shell.home')}
      </Link>

      <div className="space-y-1">
        <div className="flex items-center justify-between px-3 pb-1">
          <span className="text-xs font-semibold text-muted">{t('dashboard.my_projects')}</span>
          <button
            type="button"
            onClick={() => setCreating(true)}
            title={t('login.create_project')}
            aria-label={t('login.create_project')}
            className="rounded-md p-1 text-muted hover:bg-hover hover:text-fg"
          >
            <IconPlus className="h-4 w-4" />
          </button>
        </div>
        {loading && <p className="px-3 py-1 text-xs text-muted">{t('dashboard.loading')}</p>}
        {!loading && projects.length === 0 && <p className="px-3 py-1 text-xs text-muted">{t('dashboard.no_projects')}</p>}
        {projects.map((p) => {
          const href = `/project/${p.id}`;
          return (
            <Link key={p.id} href={href} onClick={onNavigate} className={navClass(pathname === href)}>
              <ProjectDot color={colorOf(p.id)} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="rounded-full bg-panel-2 px-2 py-0.5 text-[11px] text-muted">{p.members.length}</span>
            </Link>
          );
        })}
      </div>

      <JoinBox onJoined={afterJoin} />

      <Modal open={creating} onClose={() => setCreating(false)} size="md" title={<h2 className="text-lg font-semibold text-fg">{t('login.create_project')}</h2>}>
        <CreateProjectForm
          onDone={(project) => {
            setCreating(false);
            afterJoin(project);
          }}
        />
      </Modal>
    </nav>
  );
}

function JoinBox({ onJoined }) {
  const { t } = useT();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const normalized = code.trim().toUpperCase();
    if (!INVITE_RE.test(normalized)) return setError(t('login.err_invite_code'));
    setBusy(true);
    try {
      const project = await joinProject(normalized);
      setCode('');
      onJoined(project);
    } catch (err) {
      setError(errorText(t, err, { not_found: 'login.err_invite_not_found' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-1 space-y-2.5 rounded-xl border border-dashed p-3.5" noValidate>
      <p className="text-[13px] font-semibold text-fg">{t('shell.have_code')}</p>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError('');
          }}
          placeholder="TF-1234"
          maxLength={7}
          aria-label={t('login.invite_code')}
          className="w-0 min-w-0 flex-1 rounded-lg border bg-panel-2 px-2.5 py-2 font-mono text-sm uppercase text-fg outline-none focus:border-accent"
        />
        <button type="submit" disabled={busy} className="shrink-0 rounded-lg border bg-panel px-3 py-2 text-sm font-medium text-fg hover:bg-hover disabled:opacity-60">
          {busy ? '…' : t('login.join_submit')}
        </button>
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}

export function CreateProjectForm({ onDone }) {
  const { t } = useT();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError(t('login.err_project_name'));
    setBusy(true);
    try {
      onDone(await createProject(name.trim()));
    } catch (err) {
      setError(errorText(t, err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-muted">{t('login.create_hint')}</p>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-fg-2">{t('login.project_name')}</span>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('login.project_name_placeholder')}
          className="w-full rounded-lg border bg-panel-2 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
        />
      </label>
      {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex justify-end">
        <button type="submit" disabled={busy} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
          {busy ? t('detail.processing') : t('login.create_submit')}
        </button>
      </div>
    </form>
  );
}
