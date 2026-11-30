import { describeError, isApiError } from '@/api/errors';
import { useToastStore } from '@/stores/useToastStore';

/**
 * Thông báo lỗi cho thao tác GHI (thẻ/bài/quiz). 503 và 403 là hai trường hợp đã biết:
 * 503 ⇒ chưa lưu gì, an toàn để thử lại; 403 LESSON_REQUIRES_PRO ⇒ nội dung Pro (không ghi gì).
 */
export function notifyWriteError(e: unknown) {
  const push = useToastStore.getState().push;
  if (isApiError(e) && e.code === 'DEPENDENCY_UNAVAILABLE') push('Hệ thống đang bận — chưa lưu được. Bạn có thể thử lại ngay.', 'error');
  else if (isApiError(e) && e.code === 'LESSON_REQUIRES_PRO') push('Nội dung này thuộc gói Pro. Nâng cấp để lưu tiến độ.', 'error');
  else push(describeError(e), 'error');
}

export const isProLock = (e: unknown) => isApiError(e) && e.code === 'LESSON_REQUIRES_PRO';

export function notifyXp(xpAwarded: number, what?: string) {
  if (xpAwarded > 0) useToastStore.getState().push(`+${xpAwarded} XP${what ? ` — ${what}` : ''} 🎉`, 'success');
}
