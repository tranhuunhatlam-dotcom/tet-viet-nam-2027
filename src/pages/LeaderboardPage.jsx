import React, { useState } from 'react';
import { Trophy, Star, Award, LogIn, Loader2, AlertCircle } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

const FILTERS = [
  { id: 'totalScore', label: 'Tổng điểm' },
  { id: 'wins', label: 'Số trận thắng' },
  { id: 'level', label: 'Cấp độ' },
  { id: 'race', label: '🏎️ Đường đua' },
  { id: 'banhchung', label: '🟩 Bánh chưng' },
  { id: 'wordchain', label: '🔤 Nối từ' },
  { id: 'kitchen', label: '🍳 Bếp Tết 3D' },
];

export default function LeaderboardPage() {
  const {
    leaderboard,
    leaderboardLoading,
    leaderboardError,
    currentPlayer,
    setIsLoginModalOpen,
    isFirebaseConfigured,
  } = usePlayer();
  const [filter, setFilter] = useState('totalScore');
  const [topLimit, setTopLimit] = useState(10); // 3 | 10 | 50

  const getMetric = (p) => {
    if (filter === 'totalScore') return p.totalScore ?? p.score ?? 0;
    if (filter === 'wins') return p.gamesWon ?? p.wins ?? 0;
    if (filter === 'level') return p.level || 1;
    return (p.gameScores && p.gameScores[filter]) || 0;
  };

  const getMetricLabel = () => {
    if (filter === 'wins') return 'trận thắng';
    if (filter === 'level') return 'cấp';
    return 'điểm';
  };

  const sorted = [...leaderboard].sort((a, b) => getMetric(b) - getMetric(a));
  const myRankIndex = currentPlayer ? sorted.findIndex((p) => p.uid === currentPlayer.uid) : -1;
  const visibleRows = sorted.slice(0, topLimit);
  const top3 = sorted.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="container page-transition" style={{ padding: '32px 20px 64px' }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 16px', borderRadius: '999px', background: 'rgba(245, 197, 66, 0.16)', border: '1px solid rgba(245, 197, 66, 0.45)', color: '#ffe270', fontSize: '0.86rem', fontWeight: 700, marginBottom: '10px' }}>
          <Trophy size={16} /> Bảng Vàng Trực Tuyến
        </div>
        <h1 className="font-display text-gold-gradient" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)' }}>
          Bảng Xếp Hạng Hội Xuân 2027
        </h1>
        <p style={{ color: '#fde68a', fontSize: '0.94rem', marginTop: '6px' }}>
          {isFirebaseConfigured
            ? 'Tự động cập nhật theo thời gian thực từ Cloud Firestore.'
            : 'Kết nối Firebase để đồng bộ bảng xếp hạng toàn hệ thống.'}
        </p>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginBottom: '14px' }}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              audioEngine.playClick();
              setFilter(f.id);
            }}
            className={`btn-tet ${filter === f.id ? 'btn-gold' : 'btn-outline-gold'}`}
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Top 3 / Top 10 / Top 50 */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '24px' }}>
        {[3, 10, 50].map((lim) => (
          <button
            key={lim}
            onClick={() => {
              audioEngine.playClick();
              setTopLimit(lim);
            }}
            style={{
              padding: '5px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(245,197,66,0.45)',
              background: topLimit === lim ? 'rgba(245,197,66,0.25)' : 'transparent',
              color: topLimit === lim ? '#ffe270' : '#fde68a',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Top {lim}
          </button>
        ))}
      </div>

      {/* Current Player Rank Banner */}
      {currentPlayer ? (
        <div
          className="tet-card"
          style={{
            padding: '14px 20px',
            marginBottom: '24px',
            borderColor: '#f5c542',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.6rem' }}>{currentPlayer.avatar}</span>
            <div>
              <div style={{ fontWeight: 700, color: '#ffe270' }}>
                Thứ hạng của bạn: {myRankIndex >= 0 ? `#${myRankIndex + 1}` : 'Chưa có hạng'}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>
                {currentPlayer.username || currentPlayer.name} • Lv.{currentPlayer.level || 1}
              </div>
            </div>
          </div>
          <div style={{ fontWeight: 800, color: '#ffe270', fontSize: '1.1rem' }}>
            {getMetric(currentPlayer).toLocaleString('vi-VN')} {getMetricLabel()}
          </div>
        </div>
      ) : (
        <div className="tet-card" style={{ padding: '14px 20px', marginBottom: '24px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <span style={{ color: '#fde68a' }}>Đăng nhập để xem thứ hạng của bạn trên Bảng Vàng!</span>
          <button onClick={() => setIsLoginModalOpen(true)} className="btn-tet btn-gold" style={{ padding: '8px 16px' }}>
            <LogIn size={15} /> Đăng Nhập
          </button>
        </div>
      )}

      {leaderboardLoading ? (
        <div className="tet-card" style={{ padding: '40px', textAlign: 'center', color: '#fde68a' }}>
          <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '8px' }} />
          <div>Đang tải Bảng Xếp Hạng...</div>
        </div>
      ) : leaderboardError ? (
        <div className="tet-card" style={{ padding: '28px', textAlign: 'center', color: '#fca5a5' }}>
          <AlertCircle size={28} style={{ marginBottom: '8px' }} />
          <div>{leaderboardError}</div>
        </div>
      ) : (
        <>
          {podiumOrder.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '28px', alignItems: 'end' }}>
              {podiumOrder.map((p) => {
                const rank = sorted.findIndex((x) => x.uid === p.uid);
                const medal = ['🥇', '🥈', '🥉'][rank];
                const border = ['#f5c542', '#cbd5e1', '#fb923c'][rank];
                return (
                  <div
                    key={p.uid}
                    className="tet-card"
                    style={{
                      padding: rank === 0 ? '26px 18px' : '20px 16px',
                      textAlign: 'center',
                      borderColor: border,
                    }}
                  >
                    <div style={{ fontSize: '2.1rem' }}>{medal}</div>
                    <div style={{ fontSize: '2.6rem', margin: '6px 0' }}>{p.avatar}</div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#fff8eb' }}>{p.name}</div>
                    <div style={{ fontSize: '0.8rem', color: '#fde68a', marginBottom: '8px' }}>
                      Lv.{p.level || 1} • {p.gamesWon ?? p.wins ?? 0} trận thắng
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: border }}>
                      {getMetric(p).toLocaleString('vi-VN')} {getMetricLabel()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="tet-card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(245,197,66,0.25)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#ffe270', fontWeight: 700 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Award size={19} /> Bảng Xếp Hạng (Top {topLimit})
              </span>
              <span style={{ fontSize: '0.82rem', color: '#fde68a' }}>
                Hiển thị {visibleRows.length}/{sorted.length}
              </span>
            </div>
            {visibleRows.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#fde68a' }}>
                Chưa có dữ liệu xếp hạng. Hãy chơi một trận đấu để mở khóa Bảng Vàng!
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'rgba(42,4,8,0.65)', color: '#fde68a', fontSize: '0.84rem' }}>
                      <th style={{ padding: '12px 16px' }}>Hạng</th>
                      <th style={{ padding: '12px 16px' }}>Người chơi</th>
                      <th style={{ padding: '12px 16px' }}>Cấp độ</th>
                      <th style={{ padding: '12px 16px' }}>Thắng</th>
                      <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thành tích</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((p, idx) => (
                      <tr
                        key={p.uid}
                        style={{
                          borderTop: '1px solid rgba(245,197,66,0.14)',
                          background: currentPlayer?.uid === p.uid ? 'rgba(245,197,66,0.14)' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '12px 16px', fontWeight: 800, color: idx < 3 ? '#ffe270' : '#fff8eb' }}>#{idx + 1}</td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ marginRight: '8px', fontSize: '1.3rem' }}>{p.avatar}</span>
                          <strong style={{ color: '#fff8eb' }}>{p.name}</strong>
                        </td>
                        <td style={{ padding: '12px 16px', color: '#fde68a' }}>Lv.{p.level || 1}</td>
                        <td style={{ padding: '12px 16px', color: '#86efac' }}>{p.gamesWon ?? p.wins ?? 0}</td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 800, color: '#ffe270' }}>
                          <Star size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          {getMetric(p).toLocaleString('vi-VN')} {getMetricLabel()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {sorted.length > topLimit && topLimit < 50 && (
              <div style={{ padding: '14px', textAlign: 'center', borderTop: '1px solid rgba(245,197,66,0.14)' }}>
                <button
                  onClick={() => setTopLimit(50)}
                  className="btn-tet btn-outline-gold"
                  style={{ padding: '8px 18px', fontSize: '0.84rem' }}
                >
                  Tải thêm đến Top 50
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
