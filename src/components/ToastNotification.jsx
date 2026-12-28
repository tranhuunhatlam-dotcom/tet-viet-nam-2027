import React from 'react';
import { CheckCircle2, AlertCircle, Sparkles, X } from 'lucide-react';

export default function ToastNotification({ toast, onClose }) {
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isWin = toast.type === 'win';

  const bg = isError
    ? 'linear-gradient(135deg, #991b1b, #7f1d1d)'
    : isWin
      ? 'linear-gradient(135deg, #b45309, #78350f)'
      : 'linear-gradient(135deg, #7a0916, #4a040c)';

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 1000,
        maxWidth: '360px',
        width: 'calc(100% - 48px)',
        background: bg,
        border: '1.5px solid #f5c542',
        borderRadius: '14px',
        padding: '14px 16px',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        animation: 'pageFadeIn 0.25s ease-out',
      }}
      role="alert"
    >
      {isError ? (
        <AlertCircle size={22} color="#fca5a5" style={{ flexShrink: 0 }} />
      ) : isWin ? (
        <Sparkles size={22} color="#fde047" style={{ flexShrink: 0 }} />
      ) : (
        <CheckCircle2 size={22} color="#86efac" style={{ flexShrink: 0 }} />
      )}
      <div style={{ flex: 1, fontSize: '0.92rem', color: '#fff8eb', fontWeight: 500 }}>
        {toast.message}
      </div>
      <button
        onClick={onClose}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#fde68a',
          cursor: 'pointer',
          padding: '4px',
          display: 'flex',
        }}
        aria-label="Đóng thông báo"
      >
        <X size={18} />
      </button>
    </div>
  );
}
