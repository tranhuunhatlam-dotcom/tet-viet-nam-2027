import React, { useState } from 'react';
import {
  Home,
  Gamepad2,
  Users,
  Trophy,
  UserCircle,
  Volume2,
  VolumeX,
  LogOut,
  LogIn,
  Menu,
  X,
  Coins,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

const NAV_ITEMS = [
  { id: 'home', label: 'Trang chủ', icon: Home },
  { id: 'games', label: 'Khu trò chơi', icon: Gamepad2 },
  { id: 'rooms', label: 'Phòng chơi', icon: Users },
  { id: 'leaderboard', label: 'Bảng xếp hạng', icon: Trophy },
  { id: 'profile', label: 'Hồ sơ cá nhân', icon: UserCircle },
];

export default function Navbar({ activePage, onNavigate, isMusicOn, onToggleMusic, onNotify }) {
  const { currentPlayer, setIsLoginModalOpen, logoutPlayer } = usePlayer();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id) => {
    audioEngine.playClick();
    onNavigate(id);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    audioEngine.playClick();
    await logoutPlayer();
    onNotify?.('Đã đăng xuất khỏi tài khoản!', 'info');
  };

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 500,
        background: 'rgba(62, 4, 11, 0.94)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1.5px solid rgba(245, 197, 66, 0.35)',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.35)',
      }}
    >
      <div
        className="container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '68px',
          gap: '10px',
        }}
      >
        <button
          onClick={() => handleNav('home')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'inherit',
            textAlign: 'left',
          }}
        >
          <span style={{ fontSize: '1.75rem' }}>🏮</span>
          <div>
            <div className="font-display text-gold-gradient" style={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.15 }}>
              TẾT VIỆT NAM 2027
            </div>
            <div style={{ fontSize: '0.68rem', color: '#fde68a', letterSpacing: '0.8px' }}>
              HỘI XUÂN ONLINE
            </div>
          </div>
        </button>

        <nav className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '8px 12px',
                  borderRadius: '999px',
                  border: isActive ? '1px solid rgba(245, 197, 66, 0.7)' : '1px solid transparent',
                  background: isActive ? 'rgba(245, 197, 66, 0.2)' : 'transparent',
                  color: isActive ? '#ffe270' : '#fff8eb',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={onToggleMusic}
            title={isMusicOn ? 'Tắt nhạc Tết' : 'Bật nhạc Tết'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '7px 11px',
              borderRadius: '999px',
              border: '1px solid rgba(245, 197, 66, 0.45)',
              background: isMusicOn ? 'rgba(245, 197, 66, 0.22)' : 'rgba(255,255,255,0.06)',
              color: isMusicOn ? '#ffe270' : '#fde68a',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
            aria-label="Bật tắt nhạc Tết"
          >
            {isMusicOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hide-sm">{isMusicOn ? 'Nhạc Bật' : 'Nhạc Tắt'}</span>
          </button>

          {currentPlayer ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                background: 'rgba(122, 9, 22, 0.85)',
                border: '1px solid rgba(245, 197, 66, 0.55)',
                borderRadius: '999px',
                padding: '4px 6px 4px 10px',
              }}
            >
              <button
                onClick={() => handleNav('profile')}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
              >
                <span style={{ fontSize: '1.15rem' }}>{currentPlayer.avatar}</span>
                <div className="hide-sm" style={{ lineHeight: 1.15, textAlign: 'left' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff8eb', maxWidth: '95px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {currentPlayer.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#f5c542', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Coins size={11} /> {currentPlayer.coins.toLocaleString('vi-VN')}
                  </div>
                </div>
              </button>
              <button
                onClick={handleLogout}
                title="Đăng xuất"
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fde68a',
                  cursor: 'pointer',
                }}
                aria-label="Đăng xuất"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                audioEngine.playClick();
                setIsLoginModalOpen(true);
              }}
              className="btn-tet btn-gold"
              style={{ padding: '7px 14px', fontSize: '0.84rem' }}
            >
              <LogIn size={15} />
              <span>Đăng Nhập</span>
            </button>
          )}

          <button
            className="mobile-menu-btn"
            onClick={() => {
              audioEngine.playClick();
              setMobileOpen((v) => !v);
            }}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(245, 197, 66, 0.35)',
              borderRadius: '10px',
              width: '36px',
              height: '36px',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffe270',
              cursor: 'pointer',
            }}
            aria-label="Mở menu"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          style={{
            background: '#4a040c',
            borderTop: '1px solid rgba(245, 197, 66, 0.25)',
            padding: '10px 16px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  background: isActive ? 'rgba(245, 197, 66, 0.2)' : 'transparent',
                  color: isActive ? '#ffe270' : '#fff8eb',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.94rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <style>{`
        .mobile-menu-btn { display: none; }
        @media (max-width: 1020px) {
          .desktop-nav { display: none !important; }
          .mobile-menu-btn { display: flex !important; }
        }
        @media (max-width: 560px) {
          .hide-sm { display: none !important; }
        }
      `}</style>
    </header>
  );
}
