import { CheckCircle2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { isApiError } from '@/api/errors';
import { AudioSpeakerBtn } from '@/components/shared/AudioSpeakerBtn';
import { FuriganaRuby } from '@/components/shared/FuriganaRuby';
import { Jp } from '@/components/shared/Jp';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { GrammarPatternList } from '@/features/grammar-quiz/GrammarPatternList';
import { authHref, useIsGuest, useMe } from '@/features/auth/useAuth';
import { useSetLessonCompleted } from '@/features/progress/hooks';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/useToastStore';
import type { LessonDetail } from '@/types/curriculum';
import { ProPaywallCard } from './ProPaywallCard';
import { QueryErrorPanel } from './QueryErrorPanel';
import { VocabAutoPlayBar } from './VocabAutoPlayBar';
import { useLessonDetail } from './hooks';
import { useVocabAutoPlay } from './useVocabAutoPlay';

/** Route modal `/lessons/:lessonId` (background = "/" giữ nguyên `?level=&tab=`); F5 vẫn mở đúng bài (FE.md §4.2, §8.1). */
export function LessonDetailModal() {
  const { lessonId } = useParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const guest = useIsGuest();
  const q = useLessonDetail(lessonId);
  const close = () => navigate({ pathname: '/', search });
  const setCompleted = useSetLessonCompleted();

  const err = q.isError ? q.error : null;
  const requiresPro = isApiError(err) && err.code === 'LESSON_REQUIRES_PRO';
  const notFound = isApiError(err) && err.code === 'NOT_FOUND';
  const d = q.data;
  // Vừa mua gói: cache quyền ở BE (TTL ≤ ~3 s) có thể còn trả 403 một lát dù /me đã là Pro ⇒ thử lại tự động tối đa 4 lần (FE.md §10.5).
  const { data: me } = useMe();
  const retries = useRef(0);
  useEffect(() => {
    if (!requiresPro || me?.subscription.tier !== 'pro' || retries.current >= 4) return;
    const t = setTimeout(() => { retries.current += 1; void q.refetch(); }, 2500);
    return () => clearTimeout(t);
  }, [requiresPro, me?.subscription.tier, q.errorUpdatedAt]);   // eslint-disable-line react-hooks/exhaustive-deps
  const title = d?.title ?? (requiresPro ? 'Bài học thuộc gói Pro' : notFound ? 'Không tìm thấy bài học' : 'Đang tải bài học…');

  return (
    <Modal
      title={title}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>Đóng</Button>
          {d && guest && (
            <Link
              to={authHref('login', pathname + search)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-torii px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-rose-700"
            >
              Đăng nhập để lưu tiến độ (+50 XP)
            </Link>
          )}
          {d && !guest && (
            <Button
              variant={d.completed ? 'secondary' : 'primary'}
              loading={setCompleted.isPending}
              aria-pressed={d.completed}
              onClick={() => setCompleted.mutate({ lessonId: d.id, level: d.level, completed: !d.completed })}
            >
              {d.completed ? '✓ Đã hoàn thành bài học' : 'Đánh dấu hoàn thành (+50 XP)'}
            </Button>
          )}
        </>
      }
    >
      {q.isPending && (
        <div role="status" aria-live="polite" className="space-y-3">
          <span className="sr-only">Đang tải bài học…</span>
          <Skeleton className="h-4 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-20" />
        </div>
      )}
      {requiresPro && <ProPaywallCard />}
      {notFound && <p className="text-sm text-slate-600">Bài học này không tồn tại hoặc chưa được xuất bản.</p>}
      {err && !requiresPro && !notFound && <QueryErrorPanel error={err} onRetry={() => void q.refetch()} retrying={q.isFetching} />}
      {d && <LessonBody lesson={d} search={search} />}
    </Modal>
  );
}

function LessonBody({ lesson, search }: { lesson: LessonDetail; search: string }) {
  const quizSearch = new URLSearchParams(search);
  quizSearch.set('level', lesson.level);
  quizSearch.set('tab', 'grammar');
  quizSearch.set('lesson', lesson.id);
  const toast = useToastStore((s) => s.push);
  const playItems = useMemo(
    () => lesson.vocab.map((v) => ({ text: v.furigana, audioUrl: v.audioUrl, example: v.exampleJp })),
    [lesson.vocab],
  );
  const player = useVocabAutoPlay(playItems);
  const unsupported = () => toast('Trình duyệt chưa hỗ trợ phát âm tiếng Nhật.', 'error');
  const playFrom = (i: number) => { if (!player.playFrom(i)) unsupported(); };
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  // Cuộn từ đang đọc vào giữa khung nhìn.
  useEffect(() => {
    if (player.status === 'playing' && player.index >= 0) rowRefs.current[player.index]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [player.index, player.status]);
  return (
    <div className="space-y-6">
      <p className="text-xs font-bold uppercase text-slate-500">
        JLPT {lesson.level} • {lesson.skill.name} • {lesson.durationMinutes} phút
        {lesson.completed && (
          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 normal-case text-emerald-800">
            <CheckCircle2 aria-hidden="true" size={12} /> Đã hoàn thành bài học
          </span>
        )}
      </p>
      <p className="text-sm text-slate-700">{lesson.description}</p>

      <section aria-labelledby="vocab-h">
        <h3 id="vocab-h" className="mb-2 text-base font-extrabold">Từ vựng & Kanji ({lesson.vocab.length})</h3>
        {lesson.vocab.length > 0 && (
          <VocabAutoPlayBar
            player={player}
            total={lesson.vocab.length}
            onUnsupported={unsupported}
          />
        )}
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {lesson.vocab.map((v, i) => (
            <li
              key={v.id}
              ref={(el) => { rowRefs.current[i] = el; }}
              aria-current={player.status !== 'idle' && player.index === i ? 'true' : undefined}
              className={cn(
                'flex items-start justify-between gap-3 p-3 transition-colors',
                player.status !== 'idle' && player.index === i && 'bg-blue-50 ring-2 ring-inset ring-blue-300',
              )}
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={`Nghe tự động từ ${v.furigana} trở đi`}
                title="Bấm để nghe tự động từ đây"
                className="min-w-0 flex-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                onClick={() => {
                  if (window.getSelection()?.toString()) return; // đang bôi đen chữ để copy ⇒ không phát
                  playFrom(i);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playFrom(i); }
                }}
              >
                <p className="text-xl font-bold"><FuriganaRuby kanji={v.kanji} furigana={v.furigana} /></p>
                {v.hanViet && <span className="mr-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs font-bold text-rose-800">{v.hanViet}</span>}
                <span className="text-sm font-semibold text-slate-800">{v.meaning}</span>
                {v.exampleJp && <p className="mt-1 text-sm text-slate-600"><Jp>{v.exampleJp}</Jp>{v.exampleVi && <span className="block text-slate-500">{v.exampleVi}</span>}</p>}
              </div>
              <AudioSpeakerBtn text={v.furigana} audioUrl={v.audioUrl} label={`Nghe phát âm ${v.furigana}`} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="grammar-h">
        <h3 id="grammar-h" className="mb-2 text-base font-extrabold">Ngữ pháp ({lesson.grammars.length})</h3>
        <GrammarPatternList
          grammars={lesson.grammars}
          quizLink={lesson.quizzes.length > 0 && (
            <Link to={{ pathname: '/', search: quizSearch.toString() }} className="mt-2 inline-block text-sm font-bold text-torii hover:underline">
              Luyện Quiz bài này →
            </Link>
          )}
        />
      </section>
    </div>
  );
}
