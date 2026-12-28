import React, { useState } from 'react';
import { X, Sparkles, Mail, Lock, User, LogIn, KeyRound } from 'lucide-react';
import { usePlayer, AVATAR_OPTIONS } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

export default function PlayerModal({ onNotify }) {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    registerWithEmail,
    loginWithEmail,
    resetPassword,
    isFirebaseConfigured,
  } = usePlayer();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[0]);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLoginModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    audioEngine.playClick();
    setError('');
    setInfoMsg('');
    setSubmitting(true);

    if (mode === 'reset') {
      const res = await resetPassword(email);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error);
      } else {
        setInfoMsg('Đã gửi email đặt lại mật khẩu! Vui lòng kiểm tra hộp thư (kể cả mục Spam).');
        onNotify?.('📧 Đã gửi email khôi phục mật khẩu!', 'win');
      }
      return;
    }

    const res =
      mode === 'login'
        ? await loginWithEmail(email, password)
        : await registerWithEmail(email, password, name, avatar);

    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }

    onNotify?.(
      mode === 'register'
        ? '🎉 Đăng ký thành công! Tặng bạn 1.000 xu lì xì mở hàng!'
        : '🏮 Đăng nhập thành công! Chào mừng trở lại Hội Xuân 2027!',
      'win'
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        background: 'rgba(24, 2, 5, 0.84)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={() => setIsLoginModalOpen(false)}
    >
      <div
        className="tet-card"
        style={{
          width: '100%',
          maxWidth: '470px',
          padding: '26px',
          position: 'relative',
          animation: 'pageFadeIn 0.25s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => {
            audioEngine.playClick();
            setIsLoginModalOpen(false);
          }}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '50%',
            width: '34px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fde68a',
            cursor: 'pointer',
          }}
          aria-label="Đóng"
        >
          <X size={18} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
          <div style={{ fontSize: '2.3rem', marginBottom: '4px' }}>🏮</div>
          <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.6rem' }}>
            Tài Khoản Hội Xuân 2027
          </h2>
          <p style={{ color: '#fde68a', fontSize: '0.86rem', marginTop: '4px' }}>
            {isFirebaseConfigured
              ? 'Xác thực Firebase & đồng bộ thành tích trên mọi thiết bị.'
              : 'Chưa cấu hình file .env Firebase. Vui lòng xem hướng dẫn cấu hình.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', gap: '6px', marginBottom: '18px', background: 'rgba(42,4,8,0.6)', padding: '5px', borderRadius: '12px' }}>
          {[
            { id: 'login', label: 'Đăng Nhập' },
            { id: 'register', label: 'Đăng Ký' },
            { id: 'reset', label: 'Quên MK' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setMode(tab.id);
                setError('');
                setInfoMsg('');
              }}
              style={{
                flex: 1,
                padding: '8px',
                borderRadius: '9px',
                border: 'none',
                background: mode === tab.id ? '#f5c542' : 'transparent',
                color: mode === tab.id ? '#4a040c' : '#fde68a',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {mode === 'register' && (
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#fde68a', fontWeight: 600 }}>
                <User size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                Tên nhân vật
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Minh Anh, Tý Xuân..."
                maxLength={24}
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1.5px solid rgba(245, 197, 66, 0.45)',
                  background: 'rgba(42, 4, 8, 0.75)',
                  color: '#fff8eb',
                  fontSize: '0.96rem',
                }}
              />
            </div>
          )}

          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#fde68a', fontWeight: 600 }}>
              <Mail size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
              required
              style={{
                width: '100%',
                padding: '11px 14px',
                borderRadius: '10px',
                border: '1.5px solid rgba(245, 197, 66, 0.45)',
                background: 'rgba(42, 4, 8, 0.75)',
                color: '#fff8eb',
                fontSize: '0.96rem',
              }}
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontSize: '0.85rem', color: '#fde68a', fontWeight: 600 }}>
                <Lock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                Mật khẩu (tối thiểu 6 ký tự)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                minLength={6}
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1.5px solid rgba(245, 197, 66, 0.45)',
                  background: 'rgba(42, 4, 8, 0.75)',
                  color: '#fff8eb',
                  fontSize: '0.96rem',
                }}
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <span style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', color: '#fde68a', fontWeight: 600 }}>
                Chọn Avatar
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setAvatar(av);
                    }}
                    style={{
                      width: '42px',
                      height: '42px',
                      fontSize: '1.35rem',
                      borderRadius: '10px',
                      border: avatar === av ? '2px solid #f5c542' : '1px solid rgba(255,255,255,0.2)',
                      background: avatar === av ? 'rgba(245, 197, 66, 0.25)' : 'rgba(42,4,8,0.5)',
                      cursor: 'pointer',
                    }}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p style={{ color: '#fca5a5', fontSize: '0.85rem' }}>{error}</p>}
          {infoMsg && <p style={{ color: '#86efac', fontSize: '0.85rem' }}>{infoMsg}</p>}

          <button type="submit" disabled={submitting} className="btn-tet btn-gold" style={{ width: '100%', padding: '13px' }}>
            {mode === 'login' ? <LogIn size={18} /> : mode === 'reset' ? <KeyRound size={18} /> : <Sparkles size={18} />}
            {submitting
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng Nhập'
                : mode === 'reset'
                  ? 'Gửi Email Đặt Lại Mật Khẩu'
                  : 'Đăng Ký & Nhận 1.000 Xu'}
          </button>
        </form>
      </div>
    </div>
  );
}
