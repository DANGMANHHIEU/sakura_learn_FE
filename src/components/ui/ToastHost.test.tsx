import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOAST_DURATION_MS } from '@/lib/constants';
import { useToastStore } from '@/stores/useToastStore';
import { ToastHost } from './ToastHost';

afterEach(() => vi.useRealTimers());

describe('ToastHost', () => {
  it('xếp hàng, không ghi đè, tự đóng sau 3,6 giây, role=status', () => {
    vi.useFakeTimers();
    render(<ToastHost />);
    act(() => { useToastStore.getState().push('Một'); useToastStore.getState().push('Hai'); });
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Một')).toBeInTheDocument();
    expect(screen.getByText('Hai')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(TOAST_DURATION_MS + 10); });
    expect(screen.queryByText('Một')).not.toBeInTheDocument();
    expect(screen.queryByText('Hai')).not.toBeInTheDocument();
  });
});
