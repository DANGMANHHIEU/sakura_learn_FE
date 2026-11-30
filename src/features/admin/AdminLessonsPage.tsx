import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, Outlet, useSearchParams } from 'react-router-dom';
import { adminApi } from '@/api/admin';
import { describeError, isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { LEVEL_BADGE_CLASS, LEVELS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { QueryErrorPanel } from '@/features/curriculum/QueryErrorPanel';
import { useToastStore } from '@/stores/useToastStore';
import type { JlptLevel, PublishStatus } from '@/types/curriculum';
import type { AdminLessonRow, AdminPage } from '@/types/admin';
import { ImportExportMenu } from './ImportExportMenu';

const PAGE_SIZE = 20;
const REORDER_SIZE = 100;
const LISTS = ['admin', 'lessons'] as const;

const asLevel = (v: string | null): JlptLevel | undefined => (LEVELS.includes(v as JlptLevel) ? (v as JlptLevel) : undefined);
const asStatus = (v: string | null): PublishStatus | undefined => (v === 'draft' || v === 'published' ? v : undefined);

function problemText(e: unknown) {
  return isApiError(e) && e.fieldErrors.length ? e.fieldErrors.map((f) => f.message).join('; ') : describeError(e);
}

function Kpi({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-soft">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-2xl font-extrabold text-slate-900">{value ?? '—'}</dd>
    </div>
  );
}

export function AdminLessonsPage() {
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const [params, setParams] = useSearchParams();
  const level = asLevel(params.get('level'));
  const status = asStatus(params.get('status'));
  const q = params.get('q') ?? '';
  const page = Math.max(0, Number(params.get('page') ?? 0) || 0);

  const [qInput, setQInput] = useState(q);
  const debounced = useDebouncedValue(qInput, 300);        // lọc ở BE, debounce 300 ms (FE.md §8.2)
  useEffect(() => {
    if (debounced.trim() === q.trim()) return;
    setParams((p) => { const n = new URLSearchParams(p); if (debounced.trim()) n.set('q', debounced.trim()); else n.delete('q'); n.delete('page'); return n; }, { replace: true });
  }, [debounced, q, setParams]);

  const setParam = (k: string, v: string | undefined) =>
    setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); return n; });

  // Chỉ sắp xếp được khi xem TOÀN BỘ một cấp (BE đòi orderedIds đủ và đúng tập bài của cấp, kể cả nháp)
  const reorderMode = !!level && !q.trim() && !status;
  const size = reorderMode ? REORDER_SIZE : PAGE_SIZE;
  const listParams = { level, q: q.trim() || undefined, status, page: reorderMode ? 0 : page, size };

  const stats = useQuery({ queryKey: queryKeys.adminStats, queryFn: adminApi.stats });
  const list = useQuery({ queryKey: queryKeys.adminLessons(listParams), queryFn: () => adminApi.list(listParams), placeholderData: keepPreviousData });
  const rows = list.data?.content ?? [];

  const snapshots = () => qc.getQueriesData<AdminPage<AdminLessonRow>>({ queryKey: LISTS });
  const restore = (snap: ReturnType<typeof snapshots>) => snap.forEach(([k, v]) => qc.setQueryData(k, v));
  const patchRows = (fn: (r: AdminLessonRow) => AdminLessonRow) =>
    qc.setQueriesData<AdminPage<AdminLessonRow>>({ queryKey: LISTS }, (d) => d && { ...d, content: d.content.map(fn) });
  const settle = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.admin });
    for (const k of ['lessons', 'lesson']) void qc.invalidateQueries({ queryKey: [k] });
  };

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { status: PublishStatus } | { accessTier: string } }) => adminApi.patch(id, body),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: LISTS });
      const snap = snapshots();
      patchRows((r) => (r.id === id ? { ...r, ...body } : r));            // optimistic
      return { snap };
    },
    onError: (e, _v, ctx) => { if (ctx) restore(ctx.snap); toast(problemText(e), 'error'); },   // rollback
    onSettled: settle,
  });

  const move = useMutation({
    mutationFn: ({ ids }: { ids: string[] }) => adminApi.reorder(level!, ids),
    onMutate: async ({ ids }) => {
      await qc.cancelQueries({ queryKey: LISTS });
      const snap = snapshots();
      patchRows((r) => (ids.includes(r.id) ? { ...r, sortOrder: ids.indexOf(r.id) + 1 } : r));
      qc.setQueriesData<AdminPage<AdminLessonRow>>({ queryKey: LISTS }, (d) => d && { ...d, content: [...d.content].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) });
      return { snap };
    },
    onError: (e, _v, ctx) => { if (ctx) restore(ctx.snap); toast(problemText(e), 'error'); },
    onSettled: settle,
  });

  const [toDelete, setToDelete] = useState<AdminLessonRow | null>(null);
  const del = useMutation({
    mutationFn: (id: string) => adminApi.remove(id),
    onSuccess: () => { toast('Đã xóa bài học', 'success'); setToDelete(null); settle(); },
    onError: (e) => { toast(describeError(e), 'error'); setToDelete(null); },
  });

  const swap = (i: number, to: number) => {
    const ids = rows.map((r) => r.id);
    const a = ids[i]; const b = ids[to];
    if (a === undefined || b === undefined) return;
    ids[i] = b; ids[to] = a;
    move.mutate({ ids });
  };

  const total = list.data?.totalElements ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Quản lý Giáo trình & Bài giảng N5 – N1</h1>
          <p className="mt-1 text-sm text-slate-600">Soạn, xuất bản và sắp xếp lộ trình bài học. Học viên thấy thay đổi sau tối đa vài chục giây.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportExportMenu />
          <Link to={`/admin/lessons/new${params.toString() ? `?${params}` : ''}`} className="inline-flex items-center gap-2 rounded-xl bg-torii px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-rose-700">
            <Plus aria-hidden="true" size={16} />Đăng bài học mới
          </Link>
        </div>
      </div>

      <dl aria-label="Thống kê" className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Tổng số bài" value={stats.data?.totalLessons} />
        <Kpi label="Đang xuất bản" value={stats.data?.published} />
        <Kpi label="Tổng thẻ Flashcard" value={stats.data?.totalFlashcards} />
        <Kpi label="Bài nháp" value={stats.data?.drafts} />
      </dl>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Lọc theo cấp độ" className="flex flex-wrap gap-1">
          {[undefined, ...LEVELS].map((l) => (
            <button key={l ?? 'all'} type="button" aria-pressed={level === l} onClick={() => setParam('level', l)}
              className={cn('rounded-full px-3 py-1.5 text-sm font-semibold', level === l ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 shadow-soft hover:bg-slate-100')}>
              {l ?? 'Tất cả (N5–N1)'}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="admin-q">Tìm bài học</label>
        <input id="admin-q" type="search" value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Tìm theo tiêu đề, kỹ năng, mẫu ngữ pháp…"
          className="min-w-[16rem] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
        <label className="sr-only" htmlFor="admin-status">Lọc theo trạng thái</label>
        <select id="admin-status" value={status ?? ''} onChange={(e) => setParam('status', e.target.value || undefined)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Mọi trạng thái</option>
          <option value="published">Đã xuất bản</option>
          <option value="draft">Bản nháp</option>
        </select>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {reorderMode ? `Đang xem toàn bộ cấp ${level}: dùng nút ▲ ▼ để sắp xếp lộ trình.` : 'Chọn một cấp độ (không kèm tìm kiếm/lọc trạng thái) để sắp xếp thứ tự lộ trình.'}
      </p>

      <div className="mt-3 overflow-x-auto rounded-2xl bg-white shadow-soft">
        {list.isError && !list.data ? (
          <div className="p-4"><QueryErrorPanel error={list.error} onRetry={() => void list.refetch()} retrying={list.isFetching} /></div>
        ) : list.isPending ? (
          <div className="space-y-2 p-4"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
        ) : (
          <table className="w-full min-w-[56rem] text-left text-sm">
            <caption className="sr-only">Danh sách bài học</caption>
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="p-3">Cấp độ</th><th scope="col" className="p-3">Tiêu đề</th><th scope="col" className="p-3">Ngữ pháp trọng tâm</th>
                <th scope="col" className="p-3">Trạng thái</th><th scope="col" className="p-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">Không có bài học nào khớp bộ lọc.</td></tr>}
              {rows.map((r, i) => (
                <tr key={r.id} className="border-b border-slate-100 align-top">
                  <td className="p-3"><span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', LEVEL_BADGE_CLASS[r.level])}>{r.level}</span></td>
                  <td className="p-3">
                    <div lang="ja" className="font-jp font-bold text-slate-900">{r.title}</div>
                    <div className="text-xs text-slate-500">{r.skill.name} • {r.durationMinutes} phút</div>
                  </td>
                  <td className="p-3">
                    <div lang="ja" className="font-jp">{r.firstGrammar || <span className="text-slate-500">—</span>}</div>
                    <div className="text-xs text-slate-500">{r.grammarCount} mẫu ngữ pháp • {r.vocabCount} từ vựng</div>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-col items-start gap-1">
                      <button type="button" disabled={patch.isPending} onClick={() => patch.mutate({ id: r.id, body: { status: r.status === 'published' ? 'draft' : 'published' } })}
                        aria-label={`Trạng thái: ${r.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'} — bấm để ${r.status === 'published' ? 'chuyển về nháp' : 'xuất bản'}`}
                        className={cn('rounded-full px-2.5 py-1 text-xs font-bold', r.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700')}>
                        {r.status === 'published' ? '● Đã xuất bản' : '○ Bản nháp'}
                      </button>
                      <button type="button" disabled={patch.isPending} onClick={() => patch.mutate({ id: r.id, body: { accessTier: r.accessTier === 'free' ? 'pro' : 'free' } })}
                        aria-label={`Gói: ${r.accessTier === 'free' ? 'Học thử Free' : 'Gói Pro'} — bấm để đổi sang ${r.accessTier === 'free' ? 'Pro' : 'Free'}`}
                        className={cn('rounded-full px-2.5 py-1 text-xs font-bold', r.accessTier === 'free' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-900')}>
                        {r.accessTier === 'free' ? '🎁 Học thử Free' : '👑 Gói Pro'}
                      </button>
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      {reorderMode && (
                        <>
                          <button type="button" aria-label={`Chuyển bài ${r.title} lên`} disabled={i === 0 || move.isPending} onClick={() => swap(i, i - 1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowUp aria-hidden="true" size={16} /></button>
                          <button type="button" aria-label={`Chuyển bài ${r.title} xuống`} disabled={i === rows.length - 1 || move.isPending} onClick={() => swap(i, i + 1)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowDown aria-hidden="true" size={16} /></button>
                        </>
                      )}
                      <Link to={`/admin/lessons/${r.id}/edit${params.toString() ? `?${params}` : ''}`} aria-label={`Sửa bài ${r.title}`} className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"><Pencil aria-hidden="true" size={16} /></Link>
                      <button type="button" aria-label={`Xóa bài ${r.title}`} onClick={() => setToDelete(r)} className="rounded-lg p-2 text-red-700 hover:bg-red-50"><Trash2 aria-hidden="true" size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!reorderMode && pages > 1 && (
        <nav aria-label="Phân trang" className="mt-3 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page <= 0} onClick={() => setParam('page', String(page - 1))}>Trang trước</Button>
          <span>Trang {page + 1} / {pages} ({total} bài)</span>
          <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setParam('page', String(page + 1))}>Trang sau</Button>
        </nav>
      )}

      {toDelete && (
        <ConfirmDialog title="Xóa bài học" danger confirmLabel="Xóa" loading={del.isPending} onCancel={() => setToDelete(null)} onConfirm={() => del.mutate(toDelete.id)}>
          Xóa bài học “{toDelete.title}”? Không thể hoàn tác. Bài sẽ ẩn khỏi học viên; tiến độ và XP đã có được giữ nguyên.
        </ConfirmDialog>
      )}
      <Outlet />
    </section>
  );
}
