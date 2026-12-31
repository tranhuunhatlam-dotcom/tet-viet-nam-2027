import React, { useState } from 'react';
import { UserCircle, Edit3, Save, Coins, Star, Award, History, LogIn, LogOut, UploadCloud, ArrowRight } from 'lucide-react';
import { usePlayer, AVATAR_OPTIONS } from '../context/PlayerContext';
import { getLevelInfo, BADGE_DEFINITIONS } from '../utils/progression';
import { audioEngine } from '../utils/audio';

const GAME_LABELS = {
  race: '🏎️ Đường Đua Ngày Tết',
  banhchung: '🟩 Gói Bánh Chưng',
  wordchain: '🔤 Nối Từ Siêu Tốc',
  kitchen: '🍳 Tết Kitchen Battle 3D',
};

export default function ProfilePage({ onNotify, onOpenHistory }) {
  const {
    currentPlayer,
    gameHistory,
    onlineUsersMap,
    setIsLoginModalOpen,
    updateProfileInfo,
    logoutPlayer,
    pendingGuestData,
    migrateGuestData,
    dismissGuestData,
    claimDailyReward,
    claimDailyQuestReward,
  } = usePlayer();
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(currentPlayer?.name || '');
  const [avatarInput, setAvatarInput] = useState(currentPlayer?.avatar || AVATAR_OPTIONS[0]);

  if (!currentPlayer) {
    return (
      <div className="container page-transition" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div className="tet-card" style={{ maxWidth: '480px', margin: '0 auto', padding: '36px 24px' }}>
          <UserCircle size={54} color="#f5c542" style={{ marginBottom: '12px' }} />
          <h1 className="font-display text-gold-gradient" style={{ fontSize: '1.8rem', marginBottom: '8px' }}>
            Chưa Đăng Nhập
          </h1>
          <p style={{ color: '#fde68a', marginBottom: '20px' }}>
            Đăng nhập hoặc tạo tài khoản Firebase để xem hồ sơ, cấp độ, huy hiệu và đồng bộ lịch sử trận đấu trên mọi thiết bị.
          </p>
          <button
            onClick={() => {
              audioEngine.playClick();
              setIsLoginModalOpen(true);
            }}
            className="btn-tet btn-gold"
          >
            <LogIn size={18} /> Đăng Nhập / Đăng Ký
          </button>
        </div>
      </div>
    );
  }

  const isOnline = onlineUsersMap[currentPlayer.uid]?.online !== false;
  const totalGames = currentPlayer.gamesPlayed || 0;
  const totalWins = currentPlayer.gamesWon ?? currentPlayer.wins ?? 0;
  const totalScore = currentPlayer.totalScore ?? currentPlayer.score ?? 0;
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;
  const levelInfo = getLevelInfo(currentPlayer.xp || 0);
  const earnedSet = new Set(currentPlayer.badges || ['Người chơi mới']);
  const joinDate = currentPlayer.createdAt
    ? new Date(currentPlayer.createdAt).toLocaleDateString('vi-VN')
    : 'Hôm nay';

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    audioEngine.playClick();
    const res = await updateProfileInfo(nameInput, avatarInput);
    if (!res.ok) {
      onNotify?.(res.error, 'error');
      return;
    }
    setEditing(false);
    onNotify?.('Đã cập nhật hồ sơ thành công! ✨', 'win');
  };

  const handleMigrate = async () => {
    audioEngine.playClick();
    const res = await migrateGuestData();
    if (res?.ok) {
      onNotify?.(`Đã đồng bộ +${res.coins} xu và +${res.score} điểm chơi thử vào tài khoản!`, 'win');
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyClaimed = currentPlayer.lastDailyClaim === todayStr;
  const questClaimed = currentPlayer.lastQuestClaim === todayStr;
  const playedToday = gameHistory.some((m) => (m.createdAt || '').startsWith(todayStr));

  const handleDailyCheckin = async () => {
    audioEngine.playOpenEnvelope();
    const res = await claimDailyReward();
    if (!res.ok) {
      onNotify?.(res.error, 'error');
    } else {
      onNotify?.(`🧧 Điểm danh thành công! Nhận +${res.coins} xu & +${res.xp} XP!`, 'win');
    }
  };

  const handleDailyQuest = async () => {
    audioEngine.playWin();
    const res = await claimDailyQuestReward();
    if (!res.ok) {
      onNotify?.(res.error, 'error');
    } else {
      onNotify?.(`🎯 Hoàn thành nhiệm vụ ngày! Nhận +${res.coins} xu & +${res.xp} XP!`, 'win');
    }
  };

  return (
    <div className="container page-transition" style={{ padding: '28px 20px 64px' }}>
      {pendingGuestData && (pendingGuestData.coinsEarned > 0 || pendingGuestData.totalScore > 0) && (
        <div
          className="tet-card"
          style={{
            padding: '16px 20px',
            marginBottom: '20px',
            borderColor: '#f5c542',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ color: '#fde68a', fontSize: '0.92rem' }}>
            <UploadCloud size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
            Phát hiện thành tích chơi thử trước khi đăng nhập (+{pendingGuestData.coinsEarned} xu, +{pendingGuestData.totalScore} điểm). Bạn có muốn cộng dồn vào tài khoản này?
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={handleMigrate} className="btn-tet btn-gold" style={{ padding: '8px 14px', fontSize: '0.84rem' }}>
              Đồng Bộ Ngay
            </button>
            <button onClick={dismissGuestData} className="btn-tet btn-outline-gold" style={{ padding: '8px 14px', fontSize: '0.84rem' }}>
              Bỏ Qua
            </button>
          </div>
        </div>
      )}

      <div className="tet-card" style={{ padding: '28px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div style={{ fontSize: '3.6rem', background: 'rgba(245,197,66,0.16)', width: '84px', height: '84px', borderRadius: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #f5c542' }}>
              {currentPlayer.avatar}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 className="font-display text-gold-gradient" style={{ fontSize: '1.8rem' }}>
                  {currentPlayer.username || currentPlayer.name}
                </h1>
                <span style={{ fontSize: '0.78rem', padding: '3px 10px', borderRadius: '999px', background: isOnline ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)', color: isOnline ? '#86efac' : '#fca5a5', fontWeight: 700 }}>
                  {isOnline ? '● Online' : '○ Offline'}
                </span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#fde68a', opacity: 0.9, marginTop: '3px' }}>
                Email: <strong>{currentPlayer.email || 'Chưa cập nhật'}</strong> • Tham gia: <strong>{joinDate}</strong>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#fde68a', opacity: 0.78, marginTop: '2px' }}>
                UID: <code>{currentPlayer.uid}</code> • Cấp độ <strong>Lv.{levelInfo.level}</strong>
              </div>
              <div style={{ marginTop: '8px', width: '230px' }}>
                <div style={{ fontSize: '0.74rem', color: '#fde68a', marginBottom: '3px' }}>
                  XP: {levelInfo.currentLevelXp} / {levelInfo.nextLevelXpRequired} (Lên cấp +100 xu)
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.12)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${levelInfo.progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #f5c542, #f97316)', transition: 'width 0.3s' }} />
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                audioEngine.playClick();
                setNameInput(currentPlayer.username || currentPlayer.name);
                setAvatarInput(currentPlayer.avatar);
                setEditing((v) => !v);
              }}
              className="btn-tet btn-outline-gold"
            >
              <Edit3 size={16} /> {editing ? 'Hủy' : 'Chỉnh Sửa Hồ Sơ'}
            </button>
            <button
              onClick={async () => {
                audioEngine.playClick();
                await logoutPlayer();
                onNotify?.('Đã đăng xuất tài khoản!', 'info');
              }}
              className="btn-tet btn-red"
            >
              <LogOut size={16} /> Đăng Xuất
            </button>
          </div>
        </div>

        {editing && (
          <form onSubmit={handleSaveProfile} style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px solid rgba(245,197,66,0.25)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '5px' }}>Tên nhân vật mới</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={24}
                required
                style={{ width: '100%', maxWidth: '340px', padding: '10px 14px', borderRadius: '10px', border: '1px solid #f5c542', background: '#380208', color: '#fff8eb' }}
              />
            </div>
            <div>
              <span style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Chọn Avatar</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatarInput(av)}
                    style={{
                      width: '40px',
                      height: '40px',
                      fontSize: '1.3rem',
                      borderRadius: '10px',
                      border: avatarInput === av ? '2px solid #f5c542' : '1px solid rgba(255,255,255,0.2)',
                      background: avatarInput === av ? 'rgba(245,197,66,0.25)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <button type="submit" className="btn-tet btn-gold">
                <Save size={16} /> Lưu Thay Đổi
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Daily Rewards & Quests */}
      <div className="grid-2" style={{ marginBottom: '24px' }}>
        <div className="tet-card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#ffe270', fontSize: '1.02rem' }}>🧧 Lì Xì Điểm Danh Hàng Ngày</div>
            <div style={{ fontSize: '0.84rem', color: '#fde68a' }}>Nhận +150 xu & +30 XP mỗi ngày</div>
          </div>
          <button onClick={handleDailyCheckin} disabled={dailyClaimed} className={`btn-tet ${dailyClaimed ? 'btn-outline-gold' : 'btn-gold'}`} style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
            {dailyClaimed ? '✓ Đã Nhận Hôm Nay' : 'Nhận Lì Xì'}
          </button>
        </div>

        <div className="tet-card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#ffe270', fontSize: '1.02rem' }}>🎯 Nhiệm Vụ: Chơi 1 Trận Hôm Nay</div>
            <div style={{ fontSize: '0.84rem', color: '#fde68a' }}>Thưởng +120 xu & +40 XP ({playedToday ? '1/1' : '0/1'})</div>
          </div>
          <button onClick={handleDailyQuest} disabled={questClaimed || !playedToday} className={`btn-tet ${questClaimed ? 'btn-outline-gold' : 'btn-red'}`} style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
            {questClaimed ? '✓ Đã Hoàn Thành' : playedToday ? 'Nhận Thưởng' : 'Chưa Xong'}
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid-3" style={{ marginBottom: '24px' }}>
        <div className="tet-card" style={{ padding: '18px' }}>
          <div style={{ color: '#fde68a', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Coins size={16} color="#fb923c" /> Tổng Số Xu
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#ffe270', marginTop: '4px' }}>
            {(currentPlayer.coins || 0).toLocaleString('vi-VN')} xu
          </div>
        </div>
        <div className="tet-card" style={{ padding: '18px' }}>
          <div style={{ color: '#fde68a', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Star size={16} color="#f5c542" /> Tổng Điểm Tích Lũy
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#fff8eb', marginTop: '4px' }}>
            {totalScore.toLocaleString('vi-VN')} điểm
          </div>
        </div>
        <div className="tet-card" style={{ padding: '18px' }}>
          <div style={{ color: '#fde68a', fontSize: '0.84rem' }}>Thành Tích Thi Đấu</div>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#86efac', marginTop: '6px' }}>
            {totalWins} thắng / {totalGames} trận ({winRate}%)
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* 9 Badges Showcase */}
        <div className="tet-card" style={{ padding: '22px' }}>
          <h2 style={{ fontSize: '1.15rem', color: '#ffe270', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={19} /> Bộ Sưu Tập Huy Hiệu ({earnedSet.size}/{BADGE_DEFINITIONS.length})
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
            {BADGE_DEFINITIONS.map((b) => {
              const unlocked = earnedSet.has(b.id);
              return (
                <div
                  key={b.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: unlocked ? 'rgba(245, 197, 66, 0.16)' : 'rgba(42, 4, 8, 0.5)',
                    border: unlocked ? '1px solid rgba(245, 197, 66, 0.55)' : '1px solid rgba(255,255,255,0.1)',
                    opacity: unlocked ? 1 : 0.48,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', color: unlocked ? '#ffe270' : '#fde68a' }}>
                    {b.icon} {b.id}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#fde68a', marginTop: '2px' }}>{b.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent History + Link to Full History Page */}
        <div className="tet-card" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h2 style={{ fontSize: '1.15rem', color: '#ffe270', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <History size={19} /> Lịch Sử Trận Đấu
            </h2>
            {onOpenHistory && (
              <button
                onClick={() => {
                  audioEngine.playClick();
                  onOpenHistory();
                }}
                className="btn-tet btn-outline-gold"
                style={{ padding: '6px 12px', fontSize: '0.78rem' }}
              >
                Xem Tất Cả <ArrowRight size={13} />
              </button>
            )}
          </div>
          {gameHistory.length === 0 ? (
            <p style={{ color: '#fde68a', fontSize: '0.9rem' }}>Chưa có trận đấu nào được lưu. Hãy chơi một ván ngay!</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
              {gameHistory.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(42, 4, 8, 0.6)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#fff8eb' }}>{GAME_LABELS[m.gameType] || m.gameType}</div>
                    <div style={{ fontSize: '0.78rem', color: '#fde68a' }}>{m.summary}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontWeight: 700, color: '#ffe270' }}>
                    +{m.scoreEarned}đ / +{m.coinsEarned} xu
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
