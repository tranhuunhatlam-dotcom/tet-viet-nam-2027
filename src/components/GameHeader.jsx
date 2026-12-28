import React, { useState } from 'react';
import { ArrowLeft, Home, HelpCircle, Coins } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

export default function GameHeader({ title, icon, instructions, onBackToGames, onBackHome }) {
  const { currentPlayer, setIsLoginModalOpen } = usePlayer();
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div style={{ marginBottom: '22px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {onBackToGames && (
            <button
              onClick={() => {
                audioEngine.playClick();
                onBackToGames();
              }}
              className="btn-tet btn-outline-gold"
              style={{ padding: '8px 14px', fontSize: '0.84rem' }}
            >
              <ArrowLeft size={16} /> Trò chơi
            </button>
          )}
          <button
            onClick={() => {
              audioEngine.playClick();
              onBackHome();
            }}
            className="btn-tet btn-outline-gold"
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
          >
            <Home size={16} /> Trang chủ
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {currentPlayer ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '999px',
                background: 'rgba(245, 197, 66, 0.16)',
                border: '1px solid rgba(245, 197, 66, 0.5)',
                color: '#ffe270',
                fontWeight: 700,
                fontSize: '0.9rem',
              }}
            >
              <Coins size={16} />
              <span>{currentPlayer.coins.toLocaleString('vi-VN')} xu</span>
            </div>
          ) : (
            <button
              onClick={() => {
                audioEngine.playClick();
                setIsLoginModalOpen(true);
              }}
              className="btn-tet btn-gold"
              style={{ padding: '8px 14px', fontSize: '0.84rem' }}
            >
              Nhập tên để lưu xu
            </button>
          )}

          <button
            onClick={() => {
              audioEngine.playClick();
              setShowGuide((v) => !v);
            }}
            className="btn-tet btn-outline-gold"
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
          >
            <HelpCircle size={16} /> Hướng dẫn
          </button>
        </div>
      </div>

      <h1
        className="font-display text-gold-gradient"
        style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)', display: 'flex', alignItems: 'center', gap: '10px' }}
      >
        <span>{icon}</span>
        <span>{title}</span>
      </h1>

      {!currentPlayer && (
        <div
          style={{
            marginTop: '10px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'rgba(245, 197, 66, 0.14)',
            border: '1px solid rgba(245, 197, 66, 0.4)',
            color: '#fde68a',
            fontSize: '0.86rem',
          }}
        >
          💡 Bạn đang ở chế độ <strong>Chơi Thử</strong>. Đăng nhập tài khoản để lưu điểm, xu và lịch sử trận đấu lâu dài lên Firebase!
        </div>
      )}

      {showGuide && (
        <div
          className="tet-card"
          style={{
            marginTop: '12px',
            padding: '16px 20px',
            background: 'rgba(74, 4, 12, 0.92)',
            borderColor: '#f5c542',
            animation: 'pageFadeIn 0.2s ease-out',
          }}
        >
          <div style={{ fontWeight: 700, color: '#ffe270', marginBottom: '6px' }}>
            📖 Cách chơi {title}:
          </div>
          <p style={{ color: '#fde68a', fontSize: '0.92rem', lineHeight: 1.6 }}>{instructions}</p>
        </div>
      )}
    </div>
  );
}
