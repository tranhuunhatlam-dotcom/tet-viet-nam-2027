import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, RotateCcw, Shield, Zap, Magnet, Trophy, Clock } from 'lucide-react';
import { ref, update } from 'firebase/database';
import GameHeader from '../components/GameHeader';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { rtdb } from '../firebase/config';
import { audioEngine } from '../utils/audio';
import { triggerWinConfetti } from '../utils/effects';

const OBSTACLES = [
  { type: 'banhchung', emoji: '🟩', label: 'Bánh chưng', dodge: 'jump' },
  { type: 'flowerpot', emoji: '🪴', label: 'Chậu hoa', dodge: 'jump' },
  { type: 'kumquat', emoji: '🍊', label: 'Cây quất', dodge: 'slide' },
  { type: 'gift', emoji: '🎁', label: 'Hộp quà', dodge: 'jump' },
];

const POWERUPS = [
  { type: 'lixi', emoji: '🧧', label: 'Lì xì tăng tốc' },
  { type: 'shield', emoji: '🛡️', label: 'Khiên bảo vệ' },
  { type: 'magnet', emoji: '🧲', label: 'Nam châm xu' },
  { type: 'coin', emoji: '🪙', label: 'Xu vàng' },
];

export default function TetRaceGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  // Restore progress on F5 reconnect in multiplayer
  const myRoomPlayer = isMultiplayer && currentPlayer ? roomData.players?.[currentPlayer.uid] : null;
  const initialProgress = myRoomPlayer?.progress || 0;

  const [countdown, setCountdown] = useState(initialProgress > 0 ? 0 : 3);
  const [phase, setPhase] = useState(
    myRoomPlayer?.finished ? 'finished' : initialProgress > 0 ? 'racing' : 'countdown'
  );
  const [lane, setLane] = useState(myRoomPlayer?.lane ?? 1);
  const [action, setAction] = useState('run');
  const [progress, setProgress] = useState(initialProgress);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [entities, setEntities] = useState([]);
  const [shieldActive, setShieldActive] = useState(false);
  const [boostActive, setBoostActive] = useState(false);
  const [magnetActive, setMagnetActive] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);

  const stateRef = useRef({
    lane: myRoomPlayer?.lane ?? 1,
    action: 'run',
    progress: initialProgress,
    coins: 0,
    shield: false,
    boost: false,
    magnet: false,
    finished: Boolean(myRoomPlayer?.finished),
    elapsed: 0,
  });

  const matchIdRef = useRef(roomData?.matchId || '');

  useEffect(() => {
    if (!matchIdRef.current) {
      matchIdRef.current = `single_race_${Date.now()}`;
    }
  }, []);

  useEffect(() => {
    stateRef.current.lane = lane;
  }, [lane]);

  useEffect(() => {
    stateRef.current.action = action;
  }, [action]);

  // Countdown 3..2..1..GO
  useEffect(() => {
    if (phase !== 'countdown') return;
    const t = setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(0);
        setPhase('racing');
      } else {
        audioEngine.playClick();
        setCountdown((c) => c - 1);
      }
    }, 850);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Race elapsed timer (synchronized with roomData.startedAt in multiplayer)
  useEffect(() => {
    if (phase !== 'racing') return;
    const timer = setInterval(() => {
      if (isMultiplayer && roomData?.startedAt) {
        const sec = Math.max(0, Math.floor((Date.now() - roomData.startedAt) / 1000) - 2);
        stateRef.current.elapsed = sec;
        setElapsedSec(sec);
      } else {
        stateRef.current.elapsed += 1;
        setElapsedSec(stateRef.current.elapsed);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, isMultiplayer, roomData?.startedAt]);

  const triggerAction = useCallback((act) => {
    if (stateRef.current.finished) return;
    if (act === 'left') {
      setLane((l) => Math.max(0, l - 1));
    } else if (act === 'right') {
      setLane((l) => Math.min(2, l + 1));
    } else if (act === 'jump') {
      setAction('jump');
      setTimeout(() => setAction((cur) => (cur === 'jump' ? 'run' : cur)), 650);
    } else if (act === 'slide') {
      setAction('slide');
      setTimeout(() => setAction((cur) => (cur === 'slide' ? 'run' : cur)), 650);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (phase !== 'racing') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerAction('left');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerAction('right');
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') triggerAction('jump');
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') triggerAction('slide');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, triggerAction]);

  // Main race loop
  useEffect(() => {
    if (phase !== 'racing') return;

    let tick = 0;
    const loop = setInterval(() => {
      tick += 1;
      const speed = stateRef.current.boost ? 1.55 : 0.95;
      const nextProgress = Math.min(100, stateRef.current.progress + speed * 0.45);
      stateRef.current.progress = nextProgress;
      setProgress(nextProgress);

      setEntities((prev) => {
        const moved = prev
          .map((item) => ({ ...item, y: item.y + (stateRef.current.boost ? 5.2 : 3.8) }))
          .filter((item) => {
            if (!item.hit && item.y >= 74 && item.y <= 90) {
              const sameLane = item.lane === stateRef.current.lane;
              const magnetPull = stateRef.current.magnet && item.isPowerup;

              if (sameLane || magnetPull) {
                item.hit = true;
                if (item.isPowerup) {
                  audioEngine.playWin();
                  if (item.type === 'coin') {
                    stateRef.current.coins += 15;
                    setCoinsCollected(stateRef.current.coins);
                  } else if (item.type === 'lixi') {
                    stateRef.current.boost = true;
                    setBoostActive(true);
                    setTimeout(() => {
                      stateRef.current.boost = false;
                      setBoostActive(false);
                    }, 3000);
                  } else if (item.type === 'shield') {
                    stateRef.current.shield = true;
                    setShieldActive(true);
                  } else if (item.type === 'magnet') {
                    stateRef.current.magnet = true;
                    setMagnetActive(true);
                    setTimeout(() => {
                      stateRef.current.magnet = false;
                      setMagnetActive(false);
                    }, 4500);
                  }
                } else {
                  const dodged =
                    (item.dodge === 'jump' && stateRef.current.action === 'jump') ||
                    (item.dodge === 'slide' && stateRef.current.action === 'slide');
                  if (!dodged) {
                    if (stateRef.current.shield) {
                      stateRef.current.shield = false;
                      setShieldActive(false);
                      audioEngine.playClick();
                    } else {
                      audioEngine.playLose();
                      setHitFlash(true);
                      setTimeout(() => setHitFlash(false), 320);
                      stateRef.current.progress = Math.max(0, stateRef.current.progress - 4);
                      setProgress(stateRef.current.progress);
                    }
                  }
                }
                return false;
              }
            }
            return item.y < 102;
          });

        if (tick % 12 === 0) {
          const isPower = Math.random() < 0.4;
          const template = isPower
            ? POWERUPS[Math.floor(Math.random() * POWERUPS.length)]
            : OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
          moved.push({
            id: `${Date.now()}_${Math.random()}`,
            lane: Math.floor(Math.random() * 3),
            y: -8,
            isPowerup: isPower,
            ...template,
          });
        }
        return moved;
      });

      if (nextProgress >= 100 && !stateRef.current.finished) {
        stateRef.current.finished = true;
        setPhase('finished');
        audioEngine.playWin();
        triggerWinConfetti();

        const finalScore = Math.min(1000, 100 + stateRef.current.coins + Math.max(0, 60 - stateRef.current.elapsed));
        const earnedCoins = Math.min(500, 80 + stateRef.current.coins);

        if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
          update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
            progress: 100,
            lane: stateRef.current.lane,
            action: 'run',
            score: finalScore,
            finished: true,
            finishTime: Date.now(),
          });
        }

        recordMatchResult({
          matchId: matchIdRef.current,
          gameType: 'race',
          coinsEarned: earnedCoins,
          scoreEarned: finalScore,
          xpEarned: 45,
          isWin: true,
          summary: `Về đích Đường Đua (${stateRef.current.elapsed}s, +${earnedCoins} xu)`,
        });

        onNotify?.(`🏁 Về đích sau ${stateRef.current.elapsed}s! Nhận +${earnedCoins} xu & +${finalScore} điểm!`, 'win');
      }
    }, 60);

    return () => clearInterval(loop);
  }, [phase, isMultiplayer, currentPlayer, roomData?.code, recordMatchResult, onNotify]);

  // Real-time sync of lane, action, progress, and score to Firebase RTDB every 220ms
  useEffect(() => {
    if (!isMultiplayer || phase !== 'racing' || !rtdb || !currentPlayer || !roomData?.code) return;
    const syncTimer = setInterval(() => {
      update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
        progress: Math.round(stateRef.current.progress),
        lane: stateRef.current.lane,
        action: stateRef.current.action,
        score: Math.min(1000, 50 + stateRef.current.coins),
      });
    }, 220);
    return () => clearInterval(syncTimer);
  }, [isMultiplayer, phase, currentPlayer, roomData?.code]);

  const handleRestartSingle = () => {
    audioEngine.playClick();
    matchIdRef.current = `single_race_${Date.now()}`;
    stateRef.current = {
      lane: 1,
      action: 'run',
      progress: 0,
      coins: 0,
      shield: false,
      boost: false,
      magnet: false,
      finished: false,
      elapsed: 0,
    };
    setLane(1);
    setAction('run');
    setProgress(0);
    setElapsedSec(0);
    setCoinsCollected(0);
    setEntities([]);
    setShieldActive(false);
    setBoostActive(false);
    setMagnetActive(false);
    setCountdown(3);
    setPhase('countdown');
  };

  const raceStandings = isMultiplayer
    ? Object.values(roomData.players || {}).sort((a, b) => {
        if (a.finished && b.finished) return (a.finishTime || 0) - (b.finishTime || 0);
        if (a.finished) return -1;
        if (b.finished) return 1;
        return (b.progress || 0) - (a.progress || 0);
      })
    : [];

  const opponentsOnTrack = isMultiplayer
    ? Object.values(roomData.players || {}).filter((p) => p.uid !== currentPlayer?.uid)
    : [];

  return (
    <div className="container page-transition" style={{ padding: '20px 20px 60px' }}>
      <GameHeader
        title="Đại Chiến Đường Đua Ngày Tết"
        icon="🏎️"
        instructions="Dùng phím mũi tên Trái/Phải (hoặc nút trên màn hình) để chuyển làn, Lên để nhảy qua chướng ngại vật (Bánh chưng, Chậu hoa, Hộp quà), Xuống để trượt qua Cây quất. Thu thập Lì xì tăng tốc, Khiên bảo vệ và Nam châm hút xu!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {isMultiplayer && (
        <div className="tet-card" style={{ padding: '14px 18px', marginBottom: '16px' }}>
          <div style={{ fontSize: '0.84rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
            🏁 Bảng xếp hạng trực tuyến (Phòng {roomData.code})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {raceStandings.map((p, idx) => (
              <div key={p.uid} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ width: '24px', fontWeight: 800, color: '#f5c542' }}>#{idx + 1}</span>
                <span style={{ fontSize: '1.2rem' }}>{p.avatar}</span>
                <span style={{ width: '115px', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name} {p.online === false ? '(Mất mạng)' : ''}
                </span>
                <div style={{ flex: 1, height: '10px', background: 'rgba(255,255,255,0.12)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${p.progress || 0}%`,
                      height: '100%',
                      background: p.uid === currentPlayer?.uid ? 'linear-gradient(90deg, #f5c542, #f97316)' : '#38bdf8',
                      transition: 'width 0.2s linear',
                    }}
                  />
                </div>
                <span style={{ width: '48px', textAlign: 'right', fontSize: '0.8rem', fontWeight: 700 }}>
                  {p.finished ? '🏁' : `${p.progress || 0}%`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tet-card" style={{ padding: '18px', maxWidth: '680px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center', fontSize: '0.92rem' }}>
            <span style={{ fontWeight: 700, color: '#ffe270' }}>Tiến độ: {Math.round(progress)}%</span>
            <span style={{ fontWeight: 700, color: '#fb923c' }}>🪙 +{coinsCollected} xu</span>
            <span style={{ fontWeight: 700, color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={14} /> {elapsedSec}s
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {shieldActive && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(56,189,248,0.25)', fontSize: '0.78rem' }}><Shield size={13} /> Khiên</span>}
            {boostActive && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(245,197,66,0.3)', fontSize: '0.78rem' }}><Zap size={13} /> Tăng tốc</span>}
            {magnetActive && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(239,68,68,0.3)', fontSize: '0.78rem' }}><Magnet size={13} /> Nam châm</span>}
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            height: '380px',
            borderRadius: '16px',
            overflow: 'hidden',
            background: hitFlash
              ? 'rgba(220, 38, 38, 0.55)'
              : 'linear-gradient(180deg, #5c0610 0%, #3b040a 100%)',
            border: '2px solid rgba(245, 197, 66, 0.55)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
          }}
        >
          {[0, 1, 2].map((l) => (
            <div
              key={l}
              style={{
                borderRight: l < 2 ? '2px dashed rgba(245, 197, 66, 0.28)' : 'none',
                position: 'relative',
              }}
            />
          ))}

          {/* Obstacles & Powerups */}
          {entities.map((ent) => (
            <div
              key={ent.id}
              style={{
                position: 'absolute',
                left: `${ent.lane * 33.33 + 16.66}%`,
                top: `${ent.y}%`,
                transform: 'translate(-50%, -50%)',
                fontSize: '2.1rem',
                filter: ent.isPowerup ? 'drop-shadow(0 0 10px #f5c542)' : 'drop-shadow(0 4px 6px rgba(0,0,0,0.6))',
                pointerEvents: 'none',
              }}
            >
              {ent.emoji}
            </div>
          ))}

          {/* Other Players Rendered on Same Track */}
          {opponentsOnTrack.map((opp) => {
            const relY = Math.min(92, Math.max(10, 80 - ((opp.progress || 0) - progress) * 2.4));
            const oppLane = opp.lane ?? 1;
            const oppScale = opp.action === 'jump' ? 1.18 : opp.action === 'slide' ? 0.8 : 0.95;
            return (
              <div
                key={opp.uid}
                style={{
                  position: 'absolute',
                  left: `${oppLane * 33.33 + 16.66}%`,
                  top: `${relY}%`,
                  transform: `translate(-50%, -50%) scale(${oppScale})`,
                  transition: 'left 0.2s ease, top 0.22s linear',
                  zIndex: 4,
                  textAlign: 'center',
                  opacity: opp.online === false ? 0.45 : 0.9,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ fontSize: '2.1rem', filter: 'drop-shadow(0 0 8px #38bdf8)' }}>{opp.avatar}</div>
                <div style={{ fontSize: '0.68rem', background: 'rgba(15,23,42,0.85)', color: '#7dd3fc', padding: '1px 6px', borderRadius: '999px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {opp.name}
                </div>
              </div>
            );
          })}

          {/* Local Player Avatar */}
          <div
            style={{
              position: 'absolute',
              left: `${lane * 33.33 + 16.66}%`,
              top: action === 'jump' ? '72%' : action === 'slide' ? '86%' : '80%',
              transform: `translate(-50%, -50%) scale(${action === 'jump' ? 1.25 : action === 'slide' ? 0.82 : 1})`,
              transition: 'left 0.14s ease-out, top 0.15s ease, transform 0.15s ease',
              fontSize: '2.5rem',
              zIndex: 5,
              filter: shieldActive ? 'drop-shadow(0 0 14px #38bdf8)' : 'drop-shadow(0 6px 10px rgba(0,0,0,0.6))',
            }}
          >
            {currentPlayer?.avatar || '🐐'}
          </div>

          {phase === 'countdown' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(24, 2, 5, 0.72)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10,
              }}
            >
              <div className="font-display text-gold-gradient" style={{ fontSize: '4.5rem', fontWeight: 800 }}>
                {countdown > 0 ? countdown : 'XUẤT PHÁT!'}
              </div>
            </div>
          )}

          {phase === 'finished' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(24, 2, 5, 0.9)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
                textAlign: 'center',
                zIndex: 10,
              }}
            >
              <Trophy size={44} color="#f5c542" style={{ marginBottom: '8px' }} />
              <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.75rem', marginBottom: '6px' }}>
                Hoàn Thành Đường Đua!
              </h2>
              <p style={{ color: '#fde68a', marginBottom: '12px', fontSize: '0.92rem' }}>
                Thời gian: <strong>{elapsedSec}s</strong> • Thu thập: <strong>{coinsCollected} xu</strong>
              </p>

              {isMultiplayer && (
                <div style={{ width: '100%', maxWidth: '340px', marginBottom: '14px', textAlign: 'left', fontSize: '0.84rem' }}>
                  {raceStandings.map((p, idx) => (
                    <div key={p.uid} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: '8px', marginBottom: '4px' }}>
                      <span>#{idx + 1} {p.avatar} {p.name}</span>
                      <span style={{ color: '#ffe270', fontWeight: 700 }}>{p.finished ? 'Đã về đích' : `${p.progress || 0}%`}</span>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {!isMultiplayer ? (
                  <button onClick={handleRestartSingle} className="btn-tet btn-gold">
                    <RotateCcw size={17} /> Chơi Lại
                  </button>
                ) : (
                  <>
                    {roomData.hostId === currentPlayer?.uid && (
                      <button onClick={resetRoomToLobby} className="btn-tet btn-gold">
                        <RotateCcw size={17} /> Về Phòng Chờ Chơi Tiếp
                      </button>
                    )}
                    <button onClick={leaveRoom} className="btn-tet btn-outline-gold">
                      Rời Phòng
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px',
            marginTop: '14px',
          }}
        >
          <button onClick={() => triggerAction('left')} className="btn-tet btn-outline-gold" style={{ padding: '12px' }}>
            <ArrowLeft size={20} /> Trái
          </button>
          <button onClick={() => triggerAction('jump')} className="btn-tet btn-gold" style={{ padding: '12px' }}>
            <ArrowUp size={20} /> Nhảy
          </button>
          <button onClick={() => triggerAction('slide')} className="btn-tet btn-red" style={{ padding: '12px' }}>
            <ArrowDown size={20} /> Trượt
          </button>
          <button onClick={() => triggerAction('right')} className="btn-tet btn-outline-gold" style={{ padding: '12px' }}>
            Phải <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
