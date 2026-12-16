import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Jp } from '@/components/shared/Jp';
import { authHref, useIsGuest } from '@/features/auth/useAuth';
import { ProPaywallCard } from '@/features/curriculum/ProPaywallCard';
import { useAnswerQuiz } from '@/features/progress/hooks';
import { isProLock, notifyWriteError } from '@/features/progress/writeErrors';
import { cn } from '@/lib/utils';
import type { QuizAnswerResult, QuizQuestion } from '@/types/curriculum';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Answered { selected: number; result: QuizAnswerResult }

/**
 * Mini quiz (FE.md §8.1): chọn đáp án ⇒ `POST /quiz-questions/{id}/answers` ⇒ khóa lựa chọn, tô xanh đúng / đỏ sai,
 * hiện giải thích + dịch nghĩa (`hint`) SAU khi trả lời; `+20 XP` nếu là lần đầu (BE quyết định, FE chỉ hiển thị `xpAwarded`).
 * Phản hồi quiz của học viên không bao giờ chứa đáp án trước khi chấm. 503 ⇒ chưa lưu gì, cho chọn lại; 403 ⇒ paywall.
 */
export function MiniQuizView({ quizzes }: { quizzes: QuizQuestion[] }) {
  const answer = useAnswerQuiz();
  const guest = useIsGuest();
  const { pathname, search } = useLocation();
  const [done, setDone] = useState<Record<string, Answered>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  if (quizzes.length === 0) return <p className="text-sm text-slate-500">Bài này chưa có câu hỏi.</p>;
  if (locked) return <ProPaywallCard title="Mini Quiz của bài này thuộc gói Pro" />;

  const choose = (q: QuizQuestion, i: number) => {
    if (done[q.id] || pending) return;
    setPending(q.id);
    answer.mutate({ questionId: q.id, selectedIndex: i }, {
      onSuccess: (result) => setDone((d) => ({ ...d, [q.id]: { selected: i, result } })),
      onError: (e) => { if (isProLock(e)) setLocked(true); else notifyWriteError(e); },
      onSettled: () => setPending(null),
    });
  };

  return (
    <section aria-label="Mini Quiz" className="space-y-5">
      {guest && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">
          Bạn vẫn được chấm đúng/sai bình thường, nhưng kết quả <b>không được lưu và không cộng XP</b>.{' '}
          <Link to={authHref('login', pathname + search)} className="font-bold underline">Đăng nhập để tích điểm</Link>
        </p>
      )}
      {quizzes.map((q, qi) => {
        const a = done[q.id];
        return (
          <fieldset key={q.id} className="rounded-xl border border-slate-200 p-4" aria-busy={pending === q.id || undefined}>
            <legend className="px-1 text-sm font-bold text-slate-500">Câu {qi + 1}</legend>
            <p className="text-base font-semibold text-slate-900"><Jp>{q.question}</Jp></p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const isRight = a && i === a.result.correctIndex;
                const isWrongPick = a && i === a.selected && !a.result.correct;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={!!a || pending !== null}
                      onClick={() => choose(q, i)}
                      aria-label={`${LETTERS[i]}. ${o}${isRight ? ' — đáp án đúng' : isWrongPick ? ' — bạn chọn sai' : ''}`}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm disabled:cursor-not-allowed',
                        !a && 'border-slate-200 hover:bg-slate-50',
                        isRight && 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900',
                        isWrongPick && 'border-rose-500 bg-rose-50 font-bold text-rose-900',
                        a && !isRight && !isWrongPick && 'border-slate-200 opacity-70',
                      )}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold">{LETTERS[i]}</span>
                      <Jp>{o}</Jp>
                    </button>
                  </li>
                );
              })}
            </ul>
            {a && (
              <div role="status" className={cn('mt-3 rounded-lg p-3 text-sm', a.result.correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900')}>
                <p className="font-bold">
                  {a.result.correct ? '✅ Chính xác!' : `❌ Chưa đúng — đáp án đúng là ${LETTERS[a.result.correctIndex]}.`}
                  {a.result.xpAwarded > 0 && <span className="ml-2 rounded-full bg-amber-200 px-2 py-0.5 text-xs text-amber-900">+{a.result.xpAwarded} XP</span>}
                </p>
                {a.result.explanation && <p className="mt-1">{a.result.explanation}</p>}
                {q.hint && <p className="mt-1 text-slate-700"><span className="font-semibold">Dịch nghĩa:</span> {q.hint}</p>}
              </div>
            )}
          </fieldset>
        );
      })}
    </section>
  );
}
