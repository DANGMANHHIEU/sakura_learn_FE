import { useQuery } from '@tanstack/react-query';
import { curriculumApi } from '@/api/curriculum';
import { isApiError } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { FALLBACK_LEVEL_META, LEVELS } from '@/lib/constants';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import type { JlptLevel, JlptLevelMeta } from '@/types/curriculum';

/** Chờ kiểm tra phiên xong rồi mới tải: khách và người đăng nhập đều xem được (khách = gói Free, không có tiến độ). */
const useAuthReady = () => useAuthStore((s) => s.status !== 'unknown');

/**
 * Dữ liệu ghép bị suy giảm (X-Degraded) KHÔNG được giữ lâu: staleTime ngắn + tự lấy lại sau vài giây (FE.md §10.2).
 * Bình thường: 30 s.
 */
function useFreshness() {
  const degraded = useUiStore((s) => s.degraded.length > 0);
  return { staleTime: degraded ? 2_000 : 30_000, refetchInterval: degraded ? 5_000 : (false as const) };
}

/** Siêu dữ liệu cấp độ: cache lâu; API lỗi thì dùng bản dự phòng (FE.md §8.1). */
export function useLevelMeta(level: JlptLevel): { meta: JlptLevelMeta; fromFallback: boolean } {
  const authed = useAuthReady();
  const q = useQuery({ queryKey: queryKeys.levels, queryFn: curriculumApi.levels, enabled: authed, staleTime: Infinity });
  const found = q.data?.find((m) => m.level === level);
  return { meta: found ?? FALLBACK_LEVEL_META[level], fromFallback: !found };
}

export function useLessons(level: JlptLevel) {
  const authed = useAuthReady();
  const fresh = useFreshness();
  return useQuery({ queryKey: queryKeys.lessons(level), queryFn: () => curriculumApi.lessons(level), enabled: authed, ...fresh });
}

export function useLessonDetail(id: string | undefined, enabled = true) {
  const authed = useAuthReady();
  const fresh = useFreshness();
  return useQuery({
    queryKey: queryKeys.lesson(id ?? ''),
    queryFn: () => curriculumApi.lesson(id!),
    enabled: authed && !!id && enabled,
    // 403/404 là kết quả nghiệp vụ ổn định, không retry
    retry: (count, err) => count < 1 && (!isApiError(err) || err.status >= 500),
    ...fresh,
  });
}

export function useFlashcards(level: JlptLevel, enabled = true) {
  const authed = useAuthReady();
  const fresh = useFreshness();
  return useQuery({ queryKey: queryKeys.flashcards(level), queryFn: () => curriculumApi.flashcards(level), enabled: authed && enabled, ...fresh });
}

/** Level cuối cùng người dùng chọn — chỉ là SỞ THÍCH UI, không quyết định quyền/điểm (FE.md §6). */
const LEVEL_KEY = 'sakura.level';
export function readStoredLevel(): JlptLevel {
  try {
    const v = localStorage.getItem(LEVEL_KEY);
    return (LEVELS as string[]).includes(v ?? '') ? (v as JlptLevel) : 'N5';
  } catch {
    return 'N5';
  }
}
export function storeLevel(level: JlptLevel) {
  try { localStorage.setItem(LEVEL_KEY, level); } catch { /* chế độ riêng tư: bỏ qua */ }
}
