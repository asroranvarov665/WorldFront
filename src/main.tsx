import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorState> {
  public state: ErrorState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorState {
    return { hasError: true, message: error?.message || 'Unknown error' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Worldball crash caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#0a1652] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-2xl bg-[#120e30] border border-rose-400/40 p-5 text-center space-y-3">
            <div className="text-lg font-black text-rose-300">O‘yinda xatolik yuz berdi</div>
            <div className="text-xs text-slate-300 break-words">{this.state.message}</div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-amber-400 text-[#1b1236] font-black text-sm cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
