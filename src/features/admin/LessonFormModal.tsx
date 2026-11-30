import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm, useWatch, type FieldPath, type Resolver, type UseFormRegisterReturn, type UseFormReturn } from 'react-hook-form';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from '@/api/admin';
import { describeError, isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { AudioSpeakerBtn } from '@/components/shared/AudioSpeakerBtn';
import { FuriganaRuby } from '@/components/shared/FuriganaRuby';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { LEVELS } from '@/lib/constants';
import { isImeEnter } from '@/lib/ime';
import { useToastStore } from '@/stores/useToastStore';
import type { AdminLesson } from '@/types/curriculum';
import type { LessonInput } from '@/types/admin';
import {
  emptyGrammar, emptyQuiz, emptyVocab, makeLessonSchema, NEW_SKILL, toFieldName, toFormValues, toPayload, type LessonFormValues,
} from './lessonSchema';

type Form = UseFormReturn<LessonFormValues>;
type Section = 'vocab' | 'grammars' | 'quizzes';
const LETTERS = ['A', 'B', 'C', 'D'];

function TextField({ label, error, reg, multiline, type = 'text', jp, placeholder }: { label: string; error?: string; reg: UseFormRegisterReturn; multiline?: boolean; type?: string; jp?: boolean; placeholder?: string }) {
  const id = useId();
  const cls = `w-full rounded-lg border px-2.5 py-2 text-sm ${error ? 'border-red-500' : 'border-slate-300'} ${jp ? 'font-jp' : ''}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
      {multiline
        ? <textarea id={id} rows={2} lang={jp ? 'ja' : undefined} aria-invalid={error ? true : undefined} className={cls} placeholder={placeholder} {...reg} />
        : <input id={id} type={type} lang={jp ? 'ja' : undefined} aria-invalid={error ? true : undefined} className={cls} placeholder={placeholder} {...reg} />}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

function SectionHeader({ title, onAdd, addLabel, error }: { title: string; onAdd: () => void; addLabel: string; error?: string }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      </div>
      <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={onAdd}><Plus aria-hidden="true" size={14} />{addLabel}</Button>
    </div>
  );
}

function RowTools({ index, count, label, onMove, onRemove }: { index: number; count: number; label: string; onMove: (to: number) => void; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`Chuyển ${label} ${index + 1} lên`} disabled={index === 0} onClick={() => onMove(index - 1)} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowUp aria-hidden="true" size={16} /></button>
      <button type="button" aria-label={`Chuyển ${label} ${index + 1} xuống`} disabled={index === count - 1} onClick={() => onMove(index + 1)} className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowDown aria-hidden="true" size={16} /></button>
      <button type="button" aria-label={`Xóa ${label} ${index + 1}`} onClick={onRemove} className="rounded p-1 text-red-700 hover:bg-red-50"><Trash2 aria-hidden="true" size={16} /></button>
    </div>
  );
}

function VocabRow({ form, index, count, onMove, onRemove }: { form: Form; index: number; count: number; onMove: (to: number) => void; onRemove: () => void }) {
  const { register, control, formState: { errors } } = form;
  const e = errors.vocab?.[index];
  const kanji = useWatch({ control, name: `vocab.${index}.kanji` });
  const furigana = useWatch({ control, name: `vocab.${index}.furigana` });
  const audioUrl = useWatch({ control, name: `vocab.${index}.audioUrl` });
  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div aria-label={`Xem trước từ vựng ${index + 1}`} className="min-h-[2.5rem] text-xl font-bold">
          {kanji && furigana ? <FuriganaRuby kanji={kanji} furigana={furigana} /> : <span className="text-sm font-normal text-slate-600">Xem trước ruby</span>}
        </div>
        <RowTools index={index} count={count} label="từ vựng" onMove={onMove} onRemove={onRemove} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <TextField jp label="Kanji *" reg={register(`vocab.${index}.kanji`)} error={e?.kanji?.message} />
        <TextField jp label="Hiragana *" reg={register(`vocab.${index}.furigana`)} error={e?.furigana?.message} />
        <TextField label="Âm Hán Việt" reg={register(`vocab.${index}.hanViet`)} error={e?.hanViet?.message} />
        <TextField label="Nghĩa *" reg={register(`vocab.${index}.meaning`)} error={e?.meaning?.message} />
        <TextField jp label="Ví dụ JP" reg={register(`vocab.${index}.exampleJp`)} error={e?.exampleJp?.message} />
        <TextField label="Ví dụ VI" reg={register(`vocab.${index}.exampleVi`)} error={e?.exampleVi?.message} />
        <TextField label="Romaji" reg={register(`vocab.${index}.romaji`)} error={e?.romaji?.message} />
        <TextField label="Mẹo nhớ / chiết tự" reg={register(`vocab.${index}.tip`)} error={e?.tip?.message} />
        <TextField label="URL âm thanh" reg={register(`vocab.${index}.audioUrl`)} error={e?.audioUrl?.message} />
        <div className="flex items-end"><AudioSpeakerBtn text={furigana || kanji} audioUrl={audioUrl || undefined} label={`Nghe thử từ vựng ${index + 1}`} /></div>
      </div>
    </li>
  );
}

function GrammarRow({ form, index, count, onMove, onRemove }: { form: Form; index: number; count: number; onMove: (to: number) => void; onRemove: () => void }) {
  const { register, control, formState: { errors } } = form;
  const e = errors.grammars?.[index];
  const example = useWatch({ control, name: `grammars.${index}.exampleJp` });
  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="mb-2 flex justify-end"><RowTools index={index} count={count} label="mẫu ngữ pháp" onMove={onMove} onRemove={onRemove} /></div>
      <div className="grid gap-2 sm:grid-cols-2">
        <TextField jp label="Mẫu cấu trúc *" reg={register(`grammars.${index}.pattern`)} error={e?.pattern?.message} />
        <TextField jp label="Cách chia *" reg={register(`grammars.${index}.structure`)} error={e?.structure?.message} />
        <TextField label="Ý nghĩa *" reg={register(`grammars.${index}.meaning`)} error={e?.meaning?.message} />
        <TextField label="Lưu ý sắc thái" reg={register(`grammars.${index}.nuance`)} error={e?.nuance?.message} />
        <TextField jp label="Ví dụ JP" reg={register(`grammars.${index}.exampleJp`)} error={e?.exampleJp?.message} />
        <TextField label="Ví dụ VI" reg={register(`grammars.${index}.exampleVi`)} error={e?.exampleVi?.message} />
      </div>
      <div className="mt-1 flex justify-end"><AudioSpeakerBtn text={example} label={`Nghe thử ví dụ ngữ pháp ${index + 1}`} /></div>
    </li>
  );
}

function QuizRow({ form, index, count, onMove, onRemove }: { form: Form; index: number; count: number; onMove: (to: number) => void; onRemove: () => void }) {
  const { register, control, setValue, formState: { errors } } = form;
  const e = errors.quizzes?.[index];
  const correct = useWatch({ control, name: `quizzes.${index}.correctIndex` });
  return (
    <li className="rounded-xl border border-slate-200 p-3">
      <div className="mb-2 flex justify-end"><RowTools index={index} count={count} label="câu hỏi" onMove={onMove} onRemove={onRemove} /></div>
      <div className="grid gap-2">
        <TextField jp multiline label="Câu hỏi *" reg={register(`quizzes.${index}.question`)} error={e?.question?.message} />
        <TextField label="Dịch nghĩa / gợi ý" reg={register(`quizzes.${index}.hint`)} error={e?.hint?.message} />
        <fieldset>
          <legend className="mb-1 text-xs font-semibold text-slate-700">Đáp án * (chọn đáp án đúng)</legend>
          {e?.options && !Array.isArray(e.options) && <p role="alert" className="mb-1 text-xs text-red-700">{(e.options as { message?: string }).message}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {LETTERS.map((L, k) => {
              const oe = Array.isArray(e?.options) ? e.options[k]?.message : undefined;
              return (
                <div key={L} className="flex items-start gap-2">
                  <input type="radio" aria-label={`Đáp án đúng của câu ${index + 1} là ${L}`} className="mt-3" name={`quiz-${index}-correct`} checked={correct === k}
                    onChange={() => setValue(`quizzes.${index}.correctIndex`, k, { shouldDirty: true })} />
                  <div className="flex-1"><TextField jp label={`Đáp án ${L}`} reg={register(`quizzes.${index}.options.${k}` as FieldPath<LessonFormValues>)} error={oe} /></div>
                </div>
              );
            })}
          </div>
          {e?.correctIndex && <p role="alert" className="mt-1 text-xs text-red-700">{e.correctIndex.message}</p>}
        </fieldset>
        <TextField multiline label="Giải thích" reg={register(`quizzes.${index}.explanation`)} error={e?.explanation?.message} />
      </div>
    </li>
  );
}

/** Route modal /admin/lessons/new và /admin/lessons/:id/edit (FE.md §8.3). */
export function LessonFormModal() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const close = () => navigate(`/admin/lessons${search}`);
  const { data: lesson, error, isPending, refetch } = useQuery({
    queryKey: id ? queryKeys.adminLesson(id) : ['admin', 'lesson', 'new'],
    queryFn: () => (id ? adminApi.get(id) : Promise.resolve(null)),
    refetchOnMount: 'always',
    gcTime: 0,
  });
  const title = id ? 'Sửa bài học' : 'Đăng bài học mới';
  if (isPending) return <Modal title={title} onClose={close} wide><p role="status" className="text-sm text-slate-600">Đang tải…</p></Modal>;
  if (error) {
    return (
      <Modal title={title} onClose={close} wide footer={<Button variant="secondary" onClick={() => void refetch()}>Thử lại</Button>}>
        <p role="alert" className="text-sm text-red-800">{describeError(error)}</p>
      </Modal>
    );
  }
  return <LessonForm key={lesson?.id ?? 'new'} initial={lesson ?? null} title={title} onClose={close} />;
}

function LessonForm({ initial, title, onClose }: { initial: AdminLesson | null; title: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToastStore((s) => s.push);
  const publishRef = useRef(false);
  const [loaded, setLoaded] = useState<AdminLesson | null>(initial);
  const [sections, setSections] = useState<Partial<Record<Section, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<LessonInput | null>(null);
  const [busy, setBusy] = useState(false);

  const skillsQ = useQuery({ queryKey: queryKeys.adminSkills, queryFn: adminApi.skills, staleTime: 60_000 });
  const resolver: Resolver<LessonFormValues> = (values, ctx, opts) =>
    (zodResolver(makeLessonSchema(publishRef.current)) as unknown as Resolver<LessonFormValues>)(values, ctx, opts);
  const form = useForm<LessonFormValues>({ defaultValues: toFormValues(initial), resolver, mode: 'onSubmit' });
  const { register, control, handleSubmit, setError, clearErrors, reset, setValue, formState: { errors } } = form;
  const vocab = useFieldArray({ control, name: 'vocab' });
  const grammars = useFieldArray({ control, name: 'grammars' });
  const quizzes = useFieldArray({ control, name: 'quizzes' });
  const skillId = useWatch({ control, name: 'skillId' });
  const skills = useMemo(() => skillsQ.data ?? [], [skillsQ.data]);

  // Bài mới: mặc định kỹ năng đầu tiên khi danh sách tải xong
  useEffect(() => {
    if (!initial && !form.getValues('skillId') && skills[0]) setValue('skillId', skills[0].id);
  }, [initial, skills, form, setValue]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.admin });
    for (const k of ['lessons', 'lesson', 'flashcards']) void qc.invalidateQueries({ queryKey: [k] });   // học viên thấy nội dung mới
  };

  /** Lỗi 422 của BE: field là đường dẫn JSON (`vocab[0].kanji`) → gán vào đúng ô; lỗi cấp mảng hiện ở đầu mục. */
  function applyServerErrors(fieldErrors: { field: string; message: string }[]) {
    const sec: Partial<Record<Section, string>> = {};
    const rest: string[] = [];
    for (const fe of fieldErrors) {
      if (fe.field === 'vocab' || fe.field === 'grammars' || fe.field === 'quizzes') { sec[fe.field] = fe.message; continue; }
      const name = toFieldName(fe.field === 'skill' ? 'skillId' : fe.field);
      if (/^(level|accessTier|skillId|title|description|durationMinutes|(vocab|grammars|quizzes)\.\d+\.[\w.]+)$/.test(name)) {
        setError(name as FieldPath<LessonFormValues>, { type: 'server', message: fe.message });
      } else rest.push(`${fe.field}: ${fe.message}`);
    }
    setSections(sec);
    setFormError(rest.length ? rest.join(' · ') : null);
  }

  const save = useMutation({
    mutationFn: async ({ payload, version }: { payload: LessonInput; version?: number }) =>
      loaded ? adminApi.update(loaded.id, { ...payload, version: version ?? loaded.version }) : adminApi.create(payload),
    onSuccess: (l) => {
      toast(loaded ? 'Đã lưu bài học' : 'Đã đăng bài học mới', 'success');
      invalidate();
      void qc.removeQueries({ queryKey: queryKeys.adminLesson(l.id) });
      onClose();
    },
  });

  async function run(payload: LessonInput, version?: number) {
    setBusy(true);
    try {
      await save.mutateAsync({ payload, version });
    } catch (e) {
      if (isApiError(e) && e.code === 'VERSION_CONFLICT') setConflict(payload);
      else if (isApiError(e) && e.code === 'VALIDATION_FAILED') { applyServerErrors(e.fieldErrors); toast('Dữ liệu chưa hợp lệ — xem các ô báo lỗi.', 'error'); }
      else toast(describeError(e), 'error');
    } finally { setBusy(false); }
  }

  const onValid = (status: 'draft' | 'published') => async (v: LessonFormValues) => {
    clearErrors();
    setSections({});
    setFormError(null);
    let sid = v.skillId;
    if (sid === NEW_SKILL) {
      try {
        sid = (await adminApi.createSkill(v.newSkillName.trim())).id;
        void qc.invalidateQueries({ queryKey: queryKeys.adminSkills });
        setValue('skillId', sid);
      } catch (e) { toast(describeError(e), 'error'); return; }
    }
    await run(toPayload(v, sid, status, loaded?.version));
  };

  const submit = (status: 'draft' | 'published') => {
    publishRef.current = status === 'published';
    void handleSubmit(onValid(status), () => toast('Dữ liệu chưa hợp lệ — xem các ô báo lỗi.', 'error'))();
  };

  // Enter trong ô nhập KHÔNG submit (FE.md §9.3): chỉ nút Lưu mới gửi; Enter của IME vẫn để IME chốt chữ.
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter' || isImeEnter(e)) return;
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT') e.preventDefault();
  };

  async function reloadLatest() {
    if (!loaded) return;
    try {
      const latest = await adminApi.get(loaded.id);
      setLoaded(latest);
      reset(toFormValues(latest));
      setConflict(null);
      toast('Đã tải lại bản mới nhất từ máy chủ', 'info');
    } catch (e) { toast(describeError(e), 'error'); }
  }

  async function overwrite() {
    if (!loaded || !conflict) return;
    try {
      const latest = await adminApi.get(loaded.id);
      const payload = conflict;
      setConflict(null);
      await run(payload, latest.version);
    } catch (e) { toast(describeError(e), 'error'); }
  }

  const footer = (
    <>
      <Button variant="ghost" onClick={onClose}>Hủy</Button>
      <Button variant="secondary" loading={busy} onClick={() => submit('draft')}>Lưu nháp</Button>
      <Button loading={busy} onClick={() => submit('published')}>Lưu &amp; Xuất bản</Button>
    </>
  );

  const secErr = (s: Section) => sections[s] ?? ((errors[s] as { message?: string; root?: { message?: string } } | undefined)?.message ?? (errors[s] as { root?: { message?: string } } | undefined)?.root?.message);

  return (
    <>
      <Modal title={title} onClose={onClose} footer={footer} wide>
        <div role="presentation" onKeyDown={onKeyDown}>
        <form aria-label="Form bài học" noValidate onSubmit={(e) => e.preventDefault()}>
          {formError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">{formError}</p>}
          <h3 className="mb-2 text-sm font-extrabold text-slate-900">Thông tin chung</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="f-level" className="mb-1 block text-xs font-semibold text-slate-700">Cấp độ</label>
              <select id="f-level" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" {...register('level')}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              {errors.level && <p role="alert" className="mt-1 text-xs text-red-700">{errors.level.message}</p>}
            </div>
            <div>
              <label htmlFor="f-tier" className="mb-1 block text-xs font-semibold text-slate-700">Gói</label>
              <select id="f-tier" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" {...register('accessTier')}>
                <option value="free">🎁 Học thử Free</option>
                <option value="pro">👑 Gói Pro</option>
                {initial && initial.accessTier !== 'free' && initial.accessTier !== 'pro' && <option value={initial.accessTier}>{initial.accessTier}</option>}
              </select>
              {errors.accessTier && <p role="alert" className="mt-1 text-xs text-red-700">{errors.accessTier.message}</p>}
            </div>
            <div>
              <label htmlFor="f-skill" className="mb-1 block text-xs font-semibold text-slate-700">Kỹ năng</label>
              <select id="f-skill" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" {...register('skillId')}>
                {skills.length === 0 && <option value="">Đang tải…</option>}
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                <option value={NEW_SKILL}>+ Phân loại khác…</option>
              </select>
              {errors.skillId && <p role="alert" className="mt-1 text-xs text-red-700">{errors.skillId.message}</p>}
              {skillId === NEW_SKILL && <div className="mt-2"><TextField label="Tên phân loại mới" reg={register('newSkillName')} error={errors.newSkillName?.message} /></div>}
            </div>
            <TextField type="number" label="Thời lượng (phút)" reg={register('durationMinutes', { valueAsNumber: true })} error={errors.durationMinutes?.message} />
            <div className="sm:col-span-2"><TextField jp label="Tiêu đề *" reg={register('title')} error={errors.title?.message} /></div>
            <div className="sm:col-span-2"><TextField multiline label="Mô tả *" reg={register('description')} error={errors.description?.message} /></div>
          </div>

          <SectionHeader title="Từ vựng & Kanji" addLabel="Thêm từ vựng" onAdd={() => vocab.append(emptyVocab())} error={secErr('vocab')} />
          <ul className="grid gap-3">{vocab.fields.map((f, i) => <VocabRow key={f.id} form={form} index={i} count={vocab.fields.length} onMove={(to) => vocab.move(i, to)} onRemove={() => vocab.remove(i)} />)}</ul>

          <SectionHeader title="Ngữ pháp" addLabel="Thêm mẫu ngữ pháp" onAdd={() => grammars.append(emptyGrammar())} error={secErr('grammars')} />
          <ul className="grid gap-3">{grammars.fields.map((f, i) => <GrammarRow key={f.id} form={form} index={i} count={grammars.fields.length} onMove={(to) => grammars.move(i, to)} onRemove={() => grammars.remove(i)} />)}</ul>

          <SectionHeader title="Mini Quiz" addLabel="Thêm câu hỏi" onAdd={() => quizzes.append(emptyQuiz())} error={secErr('quizzes')} />
          <ul className="grid gap-3">{quizzes.fields.map((f, i) => <QuizRow key={f.id} form={form} index={i} count={quizzes.fields.length} onMove={(to) => quizzes.move(i, to)} onRemove={() => quizzes.remove(i)} />)}</ul>
        </form>
        </div>
      </Modal>

      {conflict && (
        <Modal
          title="Bài học đã được người khác sửa"
          onClose={() => setConflict(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConflict(null)}>Hủy</Button>
              <Button variant="secondary" onClick={() => void reloadLatest()}>Tải lại</Button>
              <Button variant="danger" onClick={() => void overwrite()}>Ghi đè</Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            Có người đã lưu bài này sau khi bạn mở form. <strong>Tải lại</strong> sẽ bỏ các thay đổi chưa lưu của bạn và lấy bản mới nhất;
            <strong> Ghi đè</strong> sẽ lưu bản của bạn lên trên bản mới nhất (thay đổi của người kia sẽ mất).
          </p>
        </Modal>
      )}
    </>
  );
}
