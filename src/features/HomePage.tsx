import { Outlet } from 'react-router-dom';
import { handleTabKeys } from '@/lib/tabKeys';
import { cn } from '@/lib/utils';
import { useMe } from '@/features/auth/useAuth';
import { FlashcardsTab } from '@/features/flashcards/FlashcardsTab';
import { GrammarQuizTab } from '@/features/grammar-quiz/GrammarQuizTab';
import { DailyGoalCard } from '@/features/progress/DailyGoalCard';
import { HanVietQuickRef } from '@/features/progress/HanVietQuickRef';
import { LessonsTab } from '@/features/curriculum/LessonsTab';
import { LevelOverviewCard } from '@/features/curriculum/LevelOverviewCard';
import { LevelSelectorBar } from '@/features/curriculum/LevelSelectorBar';
import { useFlashcards, useLessons, useLevelMeta } from '@/features/curriculum/hooks';
import { useWorkspaceParams } from '@/features/curriculum/useWorkspaceParams';
import type { WorkspaceTab } from '@/types/curriculum';

const TAB_LABEL: Record<WorkspaceTab, string> = { curriculum: 'Lộ trình bài học', flashcards: 'Flashcard Kanji & Từ vựng', grammar: 'Ngữ pháp & Mini Quiz' };
const TAB_ORDER: WorkspaceTab[] = ['curriculum', 'flashcards', 'grammar'];

/** Màn hình học viên (FE.md §8.1). Route modal (/lessons/:id, /pricing) hiển thị qua <Outlet/> trên nền trang này. */
export function HomePage() {
  const { data: me } = useMe();
  const { level, tab, lesson, setLevel, setTab, setLesson } = useWorkspaceParams();
  const { meta } = useLevelMeta(level);
  const lessons = useLessons(level);
  const cards = useFlashcards(level);

  const progress = lessons.data
    ? { done: lessons.data.filter((l) => l.completed).length, total: lessons.data.length }
    : undefined;
  const badge: Record<WorkspaceTab, number | undefined> = {
    curriculum: lessons.data?.length,
    flashcards: cards.data?.length,
    grammar: lessons.data?.filter((l) => !l.locked).length,
  };

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <h1 className="text-xl font-extrabold text-slate-900">Xin chào{me ? `, ${me.fullName}` : ''} 👋</h1>
      <LevelSelectorBar level={level} onChange={setLevel} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <LevelOverviewCard meta={meta} progress={progress} />
          <div role="tablist" aria-label="Khu vực học" className="flex gap-1 overflow-x-auto border-b border-slate-200">
            {TAB_ORDER.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                tabIndex={tab === t ? 0 : -1}
                onClick={() => setTab(t)}
                onKeyDown={(e) => handleTabKeys(e, TAB_ORDER, t, setTab, (x) => `tab-${x}`)}
                className={cn('shrink-0 border-b-2 px-4 py-2 text-sm font-bold', tab === t ? 'border-torii text-torii' : 'border-transparent text-slate-600 hover:text-slate-900')}
              >
                {TAB_LABEL[t]}
                {badge[t] !== undefined && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{badge[t]}</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'curriculum' && <LessonsTab level={level} />}
            {tab === 'flashcards' && <FlashcardsTab level={level} />}
            {tab === 'grammar' && <GrammarQuizTab level={level} lessons={lessons.data} selectedId={lesson} onSelect={setLesson} />}
          </div>
        </div>
        <div className="space-y-5"><DailyGoalCard /><HanVietQuickRef /></div>
      </div>
      <Outlet />
    </main>
  );
}
