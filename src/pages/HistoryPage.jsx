import React, { useState } from 'react';
import { History, Coins, Star, ArrowLeft, Users, Calendar } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

const GAME_LABELS = {
  race: '🏎️ Đường Đua Ngày Tết',
  banhchung: '🟩 Đại Chiến Gói Bánh Chưng',
  wordchain: '🔤 Nối Từ Siêu Tốc',
  kitchen: '🍳 Tết Kitchen Battle 3D',
};

export default function HistoryPage({ onBackProfile }) {
  const { currentPlayer, gameHistory } = usePlayer();
  const [filterGame, setFilterGame] = useState('all');
  const [selectedMatch, setSelectedMatch] = useState(null);

  if (!currentPlayer) {
    return (
      <div className="container page-transition" style={{ padding: '48px 20px', textAlign: 'center' }}>
        <div className="tet-card" style={{ maxWidth: '460px', margin: '0 auto', padding: '32px' }}>
          <History size={46} color="#f5c542" style={{ marginBottom: '12px' }} />
          <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.6rem', marginBottom: '8px' }}>
            Lịch Sử Trận Đấu
          </h2>
          <p style={{ color: '#fde68a' }}>Vui lòng đăng nhập để xem lịch sử các trận đấu đã lưu trên Firebase.</p>
        </div>
      </div>
    );
  }

  const filtered =
    filterGame === 'all'
      ? gameHistory
      : gameHistory.filter((m) => m.gameType === filterGame);

  const totalWins = gameHistory.filter((m) => m.isWin).length;
  const totalCoinsEarned = gameHistory.reduce((s, m) => s + (m.coinsEarned || 0), 0);

  return (
    <div className="container page-transition" style={{ padding: '28px 20px 64px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
        <button
          onClick={() => {
            audioEngine.playClick();
            onBackProfile();
          }}
          className="btn-tet btn-outline-gold"
          style={{ padding: '8px 16px', fontSize: '0.86rem' }}
        >
          <ArrowLeft size={16} /> Quay lại Hồ sơ
        </button>

        <h1 className="font-display text-gold-gradient" style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)' }}>
          📜 Lịch Sử Trận Đấu
        </h1>
      </div>

      {/* Summary Stats */}
      <div className="grid-3" style={{ marginBottom: '22px' }}>
        <div className="tet-card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>Số trận đã ghi nhận</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff8eb' }}>{gameHistory.length} trận</div>
        </div>
        <div className="tet-card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>Chiến thắng</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#86efac' }}>{totalWins} trận</div>
        </div>
        <div className="tet-card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>Tổng xu đã kiếm</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ffe270' }}>+{totalCoinsEarned.toLocaleString('vi-VN')} xu</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
        {[
          { id: 'all', label: 'Tất cả' },
          { id: 'race', label: '🏎️ Đường Đua' },
          { id: 'banhchung', label: '🟩 Gói Bánh Chưng' },
          { id: 'wordchain', label: '🔤 Nối Từ' },
          { id: 'kitchen', label: '🍳 Bếp Tết 3D' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => {
              audioEngine.playClick();
              setFilterGame(f.id);
            }}
            className={`btn-tet ${filterGame === f.id ? 'btn-gold' : 'btn-outline-gold'}`}
            style={{ padding: '7px 14px', fontSize: '0.84rem' }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* History List */}
      {filtered.length === 0 ? (
        <div className="tet-card" style={{ padding: '36px', textAlign: 'center', color: '#fde68a' }}>
          Chưa có trận đấu nào trong mục này. Hãy vào Khu Trò Chơi để thi đấu ngay!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filtered.map((m) => (
            <div
              key={m.id}
              className="tet-card tet-card-interactive"
              style={{
                padding: '16px 20px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
              }}
              onClick={() => {
                audioEngine.playClick();
                setSelectedMatch(selectedMatch?.id === m.id ? null : m);
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ color: '#ffe270', fontSize: '1.02rem' }}>
                    {GAME_LABELS[m.gameType] || m.gameType}
                  </strong>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      padding: '2px 9px',
                      borderRadius: '999px',
                      background: m.isWin ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                      color: m.isWin ? '#86efac' : '#fca5a5',
                      fontWeight: 700,
                    }}
                  >
                    {m.isWin ? 'Thắng' : 'Tham gia'}
                  </span>
                  {m.rank && (
                    <span style={{ fontSize: '0.76rem', color: '#fde68a', fontWeight: 700 }}>
                      Hạng #{m.rank}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#fde68a', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span><Calendar size={13} style={{ verticalAlign: 'middle' }} /> {m.createdAt ? new Date(m.createdAt).toLocaleString('vi-VN') : ''}</span>
                  {m.opponents && m.opponents.length > 0 && (
                    <span><Users size={13} style={{ verticalAlign: 'middle' }} /> Đối thủ: {m.opponents.join(', ')}</span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <span style={{ color: '#fff8eb', fontWeight: 700 }}>
                  <Star size={14} color="#f5c542" style={{ verticalAlign: 'middle' }} /> +{m.scoreEarned}đ
                </span>
                <span style={{ color: '#fb923c', fontWeight: 700 }}>
                  <Coins size={14} style={{ verticalAlign: 'middle' }} /> +{m.coinsEarned} xu
                </span>
              </div>

              {selectedMatch?.id === m.id && (
                <div style={{ width: '100%', paddingTop: '10px', borderTop: '1px solid rgba(245,197,66,0.2)', fontSize: '0.85rem', color: '#fde68a' }}>
                  <div><strong>Mã trận (matchId):</strong> <code>{m.matchId || m.id}</code></div>
                  <div><strong>Chi tiết:</strong> {m.summary}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
