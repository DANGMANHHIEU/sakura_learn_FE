import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LEVELS } from '@/lib/constants';
import { useUiStore } from '@/stores/useUiStore';
import type { JlptLevel, WorkspaceTab } from '@/types/curriculum';
import { readStoredLevel, storeLevel } from './hooks';

const TABS: WorkspaceTab[] = ['curriculum', 'flashcards', 'grammar'];

/** Level/tab/bài đang chọn nằm trên URL (`?level=&tab=&lesson=`) để chia sẻ/refresh được (FE.md §4.2, §6). */
export function useWorkspaceParams() {
  const [params, setParams] = useSearchParams();
  const resetFlashcard = useUiStore((s) => s.resetFlashcard);

  const rawLevel = (params.get('level') ?? '').toUpperCase();
  const level: JlptLevel = (LEVELS as string[]).includes(rawLevel) ? (rawLevel as JlptLevel) : readStoredLevel();
  const rawTab = params.get('tab');
  const tab: WorkspaceTab = TABS.includes(rawTab as WorkspaceTab) ? (rawTab as WorkspaceTab) : 'curriculum';
  const lesson = params.get('lesson') ?? undefined;

  const setLevel = useCallback((next: JlptLevel) => {
    storeLevel(next);
    resetFlashcard();
    setParams((p) => { const n = new URLSearchParams(p); n.set('level', next); n.delete('lesson'); return n; });
  }, [setParams, resetFlashcard]);

  const setTab = useCallback((next: WorkspaceTab) => {
    setParams((p) => { const n = new URLSearchParams(p); n.set('tab', next); return n; });
  }, [setParams]);

  const setLesson = useCallback((id: string) => {
    setParams((p) => { const n = new URLSearchParams(p); n.set('lesson', id); return n; }, { replace: true });
  }, [setParams]);

  return { level, tab, lesson, setLevel, setTab, setLesson };
}
