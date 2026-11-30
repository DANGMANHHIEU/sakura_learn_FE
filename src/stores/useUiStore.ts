import { create } from 'zustand';

interface UiState {
  /** Header X-Degraded của response gần nhất (FE.md §10.2): ví dụ ['billing','learning'] */
  degraded: string[];
  /** Suy giảm theo NGUỒN (đường dẫn): mỗi endpoint ghép tự cập nhật phần của mình, banner hiển thị phần hợp. */
  degradedBy: Record<string, string[]>;
  setDegraded: (services: string[], source?: string) => void;
  flashcardIndex: number;
  flashcardFlipped: boolean;
  setFlashcard: (index: number, flipped: boolean) => void;
  resetFlashcard: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  degraded: [],
  degradedBy: {},
  setDegraded: (services, source = '*') =>
    set((s) => {
      const by = { ...s.degradedBy };
      if (services.length === 0) delete by[source]; else by[source] = services;
      const degraded = [...new Set(Object.values(by).flat())].sort();
      return degraded.join() === s.degraded.join() && by[source]?.join() === s.degradedBy[source]?.join() ? s : { degradedBy: by, degraded };
    }),
  flashcardIndex: 0,
  flashcardFlipped: false,
  setFlashcard: (flashcardIndex, flashcardFlipped) => set({ flashcardIndex, flashcardFlipped }),
  resetFlashcard: () => set({ flashcardIndex: 0, flashcardFlipped: false }),
}));
