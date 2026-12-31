import React, { useState, useEffect } from 'react';
import {
  Users,
  PlusCircle,
  LogIn,
  Send,
  Play,
  CheckCircle2,
  LogOut,
  Copy,
  Share2,
  Lock,
  Globe,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../utils/audio';

const GAME_NAMES = {
  race: '🏎️ Đường Đua Vượt Chướng Ngại Vật Ngày Tết',
  banhchung: '🟩 Đại Chiến Gói Bánh Chưng',
  wordchain: '🔤 Nối Từ Siêu Tốc',
  kitchen: '🍳 Tết Kitchen Battle 3D',
};

export default function RoomsPage({ onNavigate, onNotify, initialGameType = 'race' }) {
  const { currentPlayer, setIsLoginModalOpen, isFirebaseConfigured } = usePlayer();
  const {
    publicRooms,
    roomData,
    roomEvent,
    createRoom,
    joinRoom,
    leaveRoom,
    toggleReady,
    sendChatMessage,
    startRoomMatch,
  } = useRoom();

  const [joinCode, setJoinCode] = useState('');
  const [gameType, setGameType] = useState(initialGameType);
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [waitSeconds, setWaitSeconds] = useState(120);
  const [isPrivate, setIsPrivate] = useState(false);
  const [level, setLevel] = useState('normal');
  const [wordMode, setWordMode] = useState('group');
  const [chatInput, setChatInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [waitLeft, setWaitLeft] = useState(null);

  useEffect(() => {
    if (!roomEvent) return;
    if (roomEvent.type === 'join') {
      onNotify?.(`🎉 ${roomEvent.name} vừa vào phòng!`, 'win');
    } else if (roomEvent.type === 'leave') {
      onNotify?.(`👋 ${roomEvent.name} đã rời phòng.`, 'info');
    }
  }, [roomEvent, onNotify]);

  // Lobby wait timer display
  useEffect(() => {
    if (!roomData || roomData.status !== 'WAITING' || !roomData.createdAt) return;
    const totalWait = roomData.waitSeconds || 120;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - roomData.createdAt) / 1000);
      setWaitLeft(Math.max(0, totalWait - elapsed));
    }, 1000);
    return () => clearInterval(interval);
  }, [roomData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    audioEngine.playClick();
    if (!currentPlayer) {
      setIsLoginModalOpen(true);
      return;
    }
    setLoading(true);
    const res = await createRoom({ gameType, maxPlayers, isPrivate, waitSeconds, level, wordMode });
    setLoading(false);
    if (!res.ok) {
      onNotify?.(res.error, 'error');
    } else {
      onNotify?.(`Đã tạo phòng ${res.code} thành công! Mời bạn bè vào chơi ngay!`, 'win');
    }
  };

  const handleJoin = async (codeToJoin) => {
    audioEngine.playClick();
    if (!currentPlayer) {
      setIsLoginModalOpen(true);
      return;
    }
    setLoading(true);
    const res = await joinRoom(codeToJoin);
    setLoading(false);
    if (!res.ok) {
      onNotify?.(res.error, 'error');
    } else {
      onNotify?.(`Đã vào phòng ${res.code}!`, 'win');
    }
  };

  const handleCopyCode = async () => {
    if (!roomData?.code) return;
    audioEngine.playClick();
    try {
      await navigator.clipboard.writeText(roomData.code);
      onNotify?.(`Đã sao chép mã phòng ${roomData.code}!`, 'win');
    } catch {
      onNotify?.(`Mã phòng của bạn là: ${roomData.code}`, 'info');
    }
  };

  const handleShareInvite = async () => {
    if (!roomData?.code) return;
    audioEngine.playClick();
    const inviteText = `🏮 Mời bạn vào phòng ${roomData.code} chơi ${GAME_NAMES[roomData.gameType]} tại Tết Việt Nam 2027 – Hội Xuân Online! Link: ${window.location.href}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Mời chơi Tết Việt Nam 2027', text: inviteText });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(inviteText);
      onNotify?.('Đã sao chép lời mời kèm mã phòng! Hãy gửi cho bạn bè nhé!', 'win');
    } catch {
      onNotify?.(inviteText, 'info');
    }
  };

  const handleStartMatch = async () => {
    audioEngine.playClick();
    const initialGameState =
      roomData.gameType === 'wordchain'
        ? {
            currentWord: 'Hoa mai',
            usedWords: ['hoa mai'],
            turnIndex: 0,
            turnStartedAt: Date.now(),
            round: 1,
          }
        : { startedAt: Date.now() };

    const res = await startRoomMatch(initialGameState);
    if (!res.ok && res.error) {
      onNotify?.(res.error, 'error');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    await sendChatMessage(chatInput);
    setChatInput('');
  };

  if (roomData) {
    const playersList = Object.values(roomData.players || {});
    const chatList = Object.entries(roomData.chat || {})
      .map(([id, msg]) => ({ id, ...msg }))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    const isHost = currentPlayer?.uid === roomData.hostId;
    const me = roomData.players?.[currentPlayer?.uid];
    const allReady = playersList.length >= 1 && playersList.every((p) => p.ready || p.uid === roomData.hostId);

    return (
      <div className="container page-transition" style={{ padding: '28px 20px 64px' }}>
        <div className="tet-card" style={{ padding: '24px', marginBottom: '22px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ padding: '4px 12px', borderRadius: '999px', background: '#f5c542', color: '#4a040c', fontWeight: 800, fontSize: '0.85rem' }}>
                  MÃ PHÒNG: {roomData.code}
                </span>
                <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'rgba(34,197,94,0.18)', color: '#86efac', fontWeight: 700, fontSize: '0.78rem' }}>
                  {roomData.status}
                </span>
                <button onClick={handleCopyCode} className="btn-tet btn-outline-gold" style={{ padding: '5px 12px', fontSize: '0.8rem' }}>
                  <Copy size={14} /> Sao chép mã
                </button>
                <button onClick={handleShareInvite} className="btn-tet btn-gold" style={{ padding: '5px 12px', fontSize: '0.8rem' }}>
                  <Share2 size={14} /> Chia sẻ lời mời
                </button>
                <span style={{ fontSize: '0.82rem', color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  {roomData.isPrivate ? <Lock size={14} /> : <Globe size={14} />}
                  {roomData.isPrivate ? 'Phòng riêng' : 'Công khai'}
                </span>
                {waitLeft !== null && (
                  <span style={{ fontSize: '0.82rem', color: '#ffe270', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={14} /> Chờ: {waitLeft}s
                  </span>
                )}
              </div>
              <h1 className="font-display text-gold-gradient" style={{ fontSize: '1.75rem', marginTop: '8px' }}>
                {GAME_NAMES[roomData.gameType] || 'Phòng Chơi Tết'}
              </h1>
            </div>

            <button
              onClick={() => {
                audioEngine.playClick();
                leaveRoom();
              }}
              className="btn-tet btn-red"
              style={{ padding: '10px 18px' }}
            >
              <LogOut size={16} /> Rời Phòng
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="tet-card" style={{ padding: '22px' }}>
            <h2 style={{ fontSize: '1.15rem', color: '#ffe270', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={19} /> Thành Viên ({playersList.length}/{roomData.maxPlayers})
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              {playersList.map((p) => (
                <div
                  key={p.uid}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background: 'rgba(42, 4, 8, 0.65)',
                    border: '1px solid rgba(245, 197, 66, 0.25)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '1.6rem' }}>{p.avatar}</span>
                    <div>
                      <div style={{ fontWeight: 700, color: '#fff8eb', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {p.name}
                        {p.uid === roomData.hostId && (
                          <span style={{ fontSize: '0.72rem', background: '#f5c542', color: '#4a040c', padding: '1px 7px', borderRadius: '999px', fontWeight: 800 }}>
                            Chủ phòng
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: p.online !== false ? '#86efac' : '#fca5a5' }}>
                        {p.online !== false ? '● Online' : '○ Offline'}
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: p.ready || p.uid === roomData.hostId ? '#86efac' : '#fde68a',
                    }}
                  >
                    {p.ready || p.uid === roomData.hostId ? '✓ Sẵn sàng' : 'Chưa sẵn sàng'}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {!isHost && (
                <button onClick={toggleReady} className="btn-tet btn-gold" style={{ flex: 1 }}>
                  <CheckCircle2 size={18} />
                  {me?.ready ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng'}
                </button>
              )}
              {isHost && (
                <button
                  onClick={handleStartMatch}
                  disabled={!allReady}
                  className="btn-tet btn-gold"
                  style={{ flex: 1 }}
                >
                  <Play size={18} />
                  {allReady ? 'BẮT ĐẦU' : 'Đợi mọi người sẵn sàng...'}
                </button>
              )}
            </div>
          </div>

          <div className="tet-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', height: '420px' }}>
            <h2 style={{ fontSize: '1.15rem', color: '#ffe270', marginBottom: '12px' }}>
              💬 Trò Chuyện Phòng Chơi
            </h2>
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '10px',
                borderRadius: '12px',
                background: 'rgba(42, 4, 8, 0.55)',
                marginBottom: '12px',
              }}
            >
              {chatList.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    fontSize: '0.88rem',
                    color: msg.isSystem ? '#f5c542' : '#fff8eb',
                    fontStyle: msg.isSystem ? 'italic' : 'normal',
                  }}
                >
                  {!msg.isSystem && (
                    <strong style={{ color: '#ffe270', marginRight: '6px' }}>
                      {msg.senderAvatar} {msg.senderName}:
                    </strong>
                  )}
                  <span>{msg.text}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
              {['👏', '🔥', '🧧', '😂', '⚡', '🎉'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    sendChatMessage(em);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: '1px solid rgba(245, 197, 66, 0.35)',
                    background: 'rgba(245, 197, 66, 0.12)',
                    fontSize: '1.05rem',
                    cursor: 'pointer',
                  }}
                  title={`Gửi biểu cảm ${em}`}
                >
                  {em}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn tin cho bạn bè..."
                maxLength={140}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '999px',
                  border: '1px solid rgba(245, 197, 66, 0.4)',
                  background: 'rgba(42, 4, 8, 0.8)',
                  color: '#fff8eb',
                }}
              />
              <button type="submit" className="btn-tet btn-gold" style={{ padding: '10px 16px' }}>
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-transition" style={{ padding: '32px 20px 64px' }}>
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <h1 className="font-display text-gold-gradient" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.5rem)' }}>
          Phòng Chơi Multiplayer Online
        </h1>
        <p style={{ color: '#fde68a', maxWidth: '640px', margin: '8px auto 0' }}>
          Tạo phòng mới hoặc nhập mã phòng gồm 6 ký tự để cùng bạn bè tranh tài qua Internet.
        </p>
      </div>

      {!isFirebaseConfigured && (
        <div
          className="tet-card"
          style={{
            padding: '18px 22px',
            marginBottom: '24px',
            borderColor: '#fb923c',
            background: 'rgba(124, 45, 18, 0.55)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#fed7aa' }}>
            <AlertTriangle size={22} color="#fb923c" />
            <span>
              Chưa cấu hình Firebase Realtime Database! Hãy thêm file <code>.env</code> để kích hoạt phòng chơi Online.
            </span>
          </div>
          <button onClick={() => onNavigate('games')} className="btn-tet btn-gold" style={{ padding: '8px 16px' }}>
            Chơi Đơn Ngay
          </button>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start', marginBottom: '28px' }}>
        <form onSubmit={handleCreate} className="tet-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '1.2rem', color: '#ffe270', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <PlusCircle size={20} /> Tạo Phòng Mới
          </h2>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Chọn trò chơi</label>
            <select
              value={gameType}
              onChange={(e) => setGameType(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#380208', color: '#fff8eb', border: '1px solid rgba(245, 197, 66, 0.45)' }}
            >
              <option value="race">🏎️ Đường Đua Vượt Chướng Ngại Vật Ngày Tết</option>
              <option value="banhchung">🟩 Đại Chiến Gói Bánh Chưng</option>
              <option value="wordchain">🔤 Nối Từ Siêu Tốc</option>
              <option value="kitchen">🍳 Tết Kitchen Battle 3D (2–4 người)</option>
            </select>
          </div>

          <div className="grid-2" style={{ gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Số người tối đa</label>
              <select
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#380208', color: '#fff8eb', border: '1px solid rgba(245, 197, 66, 0.45)' }}
              >
                <option value={2}>2 người</option>
                <option value={4}>4 người</option>
                <option value={6}>6 người</option>
                <option value={8}>8 người</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Thời gian chờ</label>
              <select
                value={waitSeconds}
                onChange={(e) => setWaitSeconds(Number(e.target.value))}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#380208', color: '#fff8eb', border: '1px solid rgba(245, 197, 66, 0.45)' }}
              >
                <option value={60}>60 giây</option>
                <option value={120}>120 giây</option>
                <option value={180}>180 giây</option>
              </select>
            </div>
          </div>

          {gameType === 'banhchung' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Cấp độ gói bánh</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#380208', color: '#fff8eb', border: '1px solid rgba(245, 197, 66, 0.45)' }}
              >
                <option value="easy">Dễ (120s)</option>
                <option value="normal">Bình thường (90s)</option>
                <option value="hard">Khó (60s)</option>
              </select>
            </div>
          )}

          {gameType === 'wordchain' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#fde68a', marginBottom: '6px' }}>Chế độ nối từ</label>
              <select
                value={wordMode}
                onChange={(e) => setWordMode(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', background: '#380208', color: '#fff8eb', border: '1px solid rgba(245, 197, 66, 0.45)' }}
              >
                <option value="group">Chơi nhóm tính điểm</option>
                <option value="elimination">Loại trực tiếp</option>
              </select>
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: '#fde68a', cursor: 'pointer' }}>
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            Phòng riêng tư (Chỉ vào bằng mã phòng)
          </label>

          <button type="submit" disabled={loading} className="btn-tet btn-gold">
            <PlusCircle size={18} /> Tạo Phòng Ngay
          </button>
        </form>

        <div className="tet-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '1.2rem', color: '#ffe270', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <LogIn size={20} /> Tham Gia Bằng Mã Phòng
          </h2>
          <p style={{ color: '#fde68a', fontSize: '0.9rem' }}>
            Nhập mã phòng gồm 6 ký tự do bạn bè gửi để vào phòng chơi chung.
          </p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="VD: TET829"
              maxLength={6}
              style={{
                flex: 1,
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1.5px solid rgba(245, 197, 66, 0.45)',
                background: 'rgba(42, 4, 8, 0.8)',
                color: '#ffe270',
                fontWeight: 800,
                letterSpacing: '2px',
                textTransform: 'uppercase',
              }}
            />
            <button
              onClick={() => handleJoin(joinCode)}
              disabled={loading || joinCode.trim().length !== 6}
              className="btn-tet btn-red"
            >
              Vào Phòng
            </button>
          </div>
        </div>
      </div>

      <div className="tet-card" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '1.2rem', color: '#ffe270', marginBottom: '16px' }}>
          🌐 Phòng Công Khai Đang Mở ({publicRooms.length})
        </h2>
        {publicRooms.length === 0 ? (
          <p style={{ color: '#fde68a', opacity: 0.85 }}>
            Hiện chưa có phòng công khai nào. Hãy là người đầu tiên tạo phòng!
          </p>
        ) : (
          <div className="grid-3">
            {publicRooms.map((r) => {
              const count = Object.keys(r.players || {}).length;
              const isPlaying = r.status === 'PLAYING' || r.status === 'playing';
              return (
                <div
                  key={r.code}
                  style={{
                    padding: '16px',
                    borderRadius: '14px',
                    background: 'rgba(42, 4, 8, 0.65)',
                    border: '1px solid rgba(245, 197, 66, 0.3)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontWeight: 800, color: '#f5c542' }}>#{r.code}</span>
                      <span style={{ fontSize: '0.8rem', color: isPlaying ? '#fca5a5' : '#86efac' }}>
                        {isPlaying ? 'Đang đấu' : 'Đang chờ'}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, color: '#fff8eb', marginBottom: '4px' }}>
                      {GAME_NAMES[r.gameType]}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>
                      Chủ phòng: {r.hostName} • {count}/{r.maxPlayers} người
                    </div>
                  </div>
                  <button
                    onClick={() => handleJoin(r.code)}
                    disabled={isPlaying || count >= r.maxPlayers}
                    className="btn-tet btn-gold"
                    style={{ padding: '8px 14px', fontSize: '0.85rem', width: '100%' }}
                  >
                    {isPlaying ? 'Đang đấu' : count >= r.maxPlayers ? 'Phòng đầy' : 'Tham Gia'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
