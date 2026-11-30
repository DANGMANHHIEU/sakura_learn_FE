import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { adminApi } from '@/api/admin';
import { describeError, isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { useToastStore } from '@/stores/useToastStore';
import type { ImportError, ImportMode, ImportReport } from '@/types/admin';

const MAX_BYTES = 10 * 1024 * 1024;

const mapErrors = (e: unknown): ImportError[] =>
  isApiError(e) && e.fieldErrors.length ? e.fieldErrors.map((f) => ({ path: f.field, message: f.message })) : [{ path: 'file', message: describeError(e) }];

/** Xuất / Nhập JSON giáo trình (FE.md §10.4): nhập luôn dryRun trước, có lỗi ⇒ không cho áp dụng. */
export function ImportExportMenu() {
  const toast = useToastStore((s) => s.push);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [exporting, setExporting] = useState(false);

  async function doExport() {
    setExporting(true);
    try {
      const { blob, filename } = await adminApi.exportJson();       // fetch có Bearer rồi blob (không dùng <a href> trần)
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename ?? `sakuralearn_curriculum_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Đã xuất giáo trình', 'success');
    } catch (e) {
      toast(describeError(e), 'error');
    } finally { setExporting(false); }
  }

  return (
    <>
      <Button variant="secondary" loading={exporting} onClick={() => void doExport()}><Download aria-hidden="true" size={16} />Xuất JSON</Button>
      <Button variant="secondary" onClick={() => fileInput.current?.click()}><Upload aria-hidden="true" size={16} />Nhập JSON</Button>
      <input
        ref={fileInput} type="file" accept="application/json,.json" aria-label="Chọn tệp JSON để nhập" className="sr-only" tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = '';
          if (!f) return;
          if (f.size > MAX_BYTES) { toast('Tệp quá lớn (tối đa 10 MB)', 'error'); return; }
          setFile(f);
        }}
      />
      {file && <ImportDialog file={file} onClose={() => setFile(null)} />}
    </>
  );
}

function ImportDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setReport(null);
    adminApi.importJson(file, mode, true)
      .then((r) => { if (!cancelled) setReport(r); })
      .catch((e) => { if (!cancelled) setReport({ toCreate: 0, toUpdate: 0, toSoftDelete: 0, errors: mapErrors(e) }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [file, mode]);

  const hasErrors = (report?.errors.length ?? 0) > 0;
  const nothing = !!report && report.toCreate + report.toUpdate + report.toSoftDelete === 0;

  async function apply() {
    setApplying(true);
    try {
      const r = await adminApi.importJson(file, mode, false);
      toast(`Đã nhập: tạo ${r.toCreate}, cập nhật ${r.toUpdate}${r.toSoftDelete ? `, xóa mềm ${r.toSoftDelete}` : ''} bài`, 'success');
      void qc.invalidateQueries({ queryKey: queryKeys.admin });
      for (const k of ['lessons', 'lesson', 'flashcards']) void qc.invalidateQueries({ queryKey: [k] });
      onClose();
    } catch (e) {
      setConfirm(false);
      setReport((prev) => ({ toCreate: prev?.toCreate ?? 0, toUpdate: prev?.toUpdate ?? 0, toSoftDelete: prev?.toSoftDelete ?? 0, errors: mapErrors(e) }));
      toast('Không áp dụng được — tệp có lỗi', 'error');
    } finally { setApplying(false); }
  }

  return (
    <>
      <Modal
        title="Nhập giáo trình từ JSON"
        onClose={onClose}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>Hủy</Button>
            <Button disabled={loading || hasErrors || nothing || !report} onClick={() => setConfirm(true)}>Áp dụng</Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-700">Tệp: <strong>{file.name}</strong> ({Math.ceil(file.size / 1024)} KB)</p>
        <fieldset className="mb-4">
          <legend className="mb-1 text-sm font-semibold text-slate-800">Chế độ nhập</legend>
          <label className="mr-6 inline-flex items-center gap-2 text-sm">
            <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />Gộp (merge, theo <code>id</code>)
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />Thay thế toàn bộ (replace)
          </label>
        </fieldset>

        {loading && <p role="status" className="text-sm text-slate-600">Đang kiểm tra tệp (chạy thử, chưa ghi gì)…</p>}
        {report && !loading && (
          <section aria-label="Kết quả chạy thử">
            <dl className="mb-3 grid grid-cols-3 gap-3 text-center text-sm">
              <div className="rounded-xl bg-emerald-50 p-3"><dt className="text-xs text-slate-600">Sẽ tạo</dt><dd className="text-xl font-extrabold">{report.toCreate}</dd></div>
              <div className="rounded-xl bg-blue-50 p-3"><dt className="text-xs text-slate-600">Sẽ cập nhật</dt><dd className="text-xl font-extrabold">{report.toUpdate}</dd></div>
              <div className="rounded-xl bg-amber-50 p-3"><dt className="text-xs text-slate-600">Sẽ xóa mềm</dt><dd className="text-xl font-extrabold">{report.toSoftDelete}</dd></div>
            </dl>
            {hasErrors ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="mb-2 text-sm font-bold text-red-900">Tệp có {report.errors.length} lỗi — không thể áp dụng. Sửa tệp rồi chọn lại.</p>
                <table className="w-full text-left text-xs">
                  <thead><tr><th scope="col" className="pr-3">Vị trí</th><th scope="col">Lỗi</th></tr></thead>
                  <tbody>{report.errors.map((e, i) => <tr key={i}><td className="pr-3 font-mono align-top">{e.path}</td><td>{e.message}</td></tr>)}</tbody>
                </table>
              </div>
            ) : nothing ? <p className="text-sm text-slate-600">Tệp không có thay đổi nào để áp dụng.</p> : <p className="text-sm text-emerald-800">Tệp hợp lệ. Bấm “Áp dụng” để xác nhận.</p>}
          </section>
        )}
      </Modal>
      {confirm && report && (
        <ConfirmDialog title="Áp dụng nhập giáo trình?" danger={mode === 'replace' && report.toSoftDelete > 0} confirmLabel="Áp dụng" loading={applying} onCancel={() => setConfirm(false)} onConfirm={() => void apply()}>
          <p>Chế độ <strong>{mode === 'replace' ? 'Thay thế toàn bộ' : 'Gộp'}</strong>: tạo <strong>{report.toCreate}</strong> bài, cập nhật <strong>{report.toUpdate}</strong> bài
            {mode === 'replace' && <> và <strong>xóa mềm {report.toSoftDelete} bài</strong> không có trong tệp</>}.</p>
          {mode === 'replace' && <p className="mt-2">Bài bị xóa mềm sẽ ẩn khỏi học viên; tiến độ và XP của học viên được giữ nguyên.</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
