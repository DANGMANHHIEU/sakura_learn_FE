import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error, info.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-20 max-w-md rounded-2xl bg-white p-6 text-center shadow-card">
        <h1 className="text-lg font-extrabold">Đã xảy ra lỗi</h1>
        <p className="mt-2 text-sm text-slate-600">Vui lòng tải lại trang. Nếu lỗi lặp lại, hãy liên hệ hỗ trợ.</p>
        <button type="button" className="mt-4 rounded-xl bg-torii px-4 py-2 text-sm font-bold text-white" onClick={() => location.reload()}>
          Tải lại
        </button>
      </div>
    );
  }
}
