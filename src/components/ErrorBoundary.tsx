import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  detail: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    detail: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Terjadi gangguan pada aplikasi.';
    let detail = error.message;

    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          message = 'Akses data ditolak oleh aturan keamanan.';
          detail = `Operasi ${parsed.operationType} pada ${parsed.path || '-'} tidak diizinkan. Pastikan Anda masuk dengan akun Google terverifikasi.`;
        } else if (parsed.error.toLowerCase().includes('quota')) {
          message = 'Kuota harian basis data tercapai.';
          detail = 'Silakan coba kembali besok setelah kuota direset.';
        } else {
          detail = parsed.error;
        }
      }
    } catch {
      // keep raw message
    }

    return {
      hasError: true,
      message,
      detail,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', detail: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900 mb-2">
              {this.state.message}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {this.state.detail}
            </p>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
