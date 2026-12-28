import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Trophy, Clock, Users, RotateCcw, ArrowUp, Zap, Crown } from 'lucide-react';
import { ref, update, runTransaction } from 'firebase/database';
import GameHeader from '../../components/GameHeader';
import { usePlayer } from '../../context/PlayerContext';
import { useRoom } from '../../context/RoomContext';
import { rtdb } from '../../firebase/config';
import { audioEngine } from '../../utils/audio';
import { triggerWinConfetti, triggerFireworksBurst } from '../../utils/effects';
import { TetFallEngine, QUALITY_PRESETS, detectRecommendedQuality } from './fallEngine';
import { buildMapDefinition, DIFFICULTY_PRESETS } from './fallMaps';
import { generateMatchSeed, pickRandomMatchMaps, resolveMatchMap } from './core/randomMapManager';
import { MapLoadingManager } from './core/mapLoadingManager';
import { MAP_TYPES, getMapsByType } from './maps/mapRegistry';

function VirtualJoystick({ onMove }) {
  const baseRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeRef = useRef(false);

  const updateStick = (clientX, clientY) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={baseRef}
      onTouchStart={(e) => {
        activeRef.current = true;
        updateStick(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchMove={(e) => {
        if (!activeRef.current) return;
        updateStick(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={() => {
        activeRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }}
      style={{
        width: '108px',
        height: '108px',
        borderRadius: '50%',
        background: 'rgba(74, 4, 12, 0.72)',
        border: '2px solid rgba(245, 197, 66, 0.65)',
        position: 'relative',
        touchAction: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '42px',
          height: '42px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #ffe270, #f59e0b)',
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
        }}
      />
    </div>
  );
}

export default function TetFallGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const myRoomPlayer = isMultiplayer && currentPlayer ? roomData.players?.[currentPlayer.uid] : null;
  const mpRound = isMultiplayer ? roomData.gameState?.round || 1 : null;

  const [difficulty, setDifficulty] = useState(roomData?.level || 'normal');
  const [quality, setQuality] = useState(() => detectRecommendedQuality());
  const [singleSeed, setSingleSeed] = useState(() => generateMatchSeed());
  const [singleOrder, setSingleOrder] = useState(() => pickRandomMatchMaps(generateMatchSeed()));
  const [roundNum, setRoundNum] = useState(mpRound || 1);
  const [loadingState, setLoadingState] = useState({ status: 'idle', error: null });
  const isResuming = Boolean(isMultiplayer && myRoomPlayer && (myRoomPlayer.progress > 0 || myRoomPlayer.cpIndex > 0));
  const [countdown, setCountdown] = useState(isResuming ? 0 : 3);
  const [phase, setPhase] = useState(
    myRoomPlayer?.eliminated
      ? 'eliminated'
      : myRoomPlayer?.finished
        ? (mpRound === 3 ? 'champion' : 'qualified')
        : isResuming
          ? 'playing'
          : 'countdown'
  ); // countdown | playing | qualified | eliminated | champion | summary

  const activeMapInfo = isMultiplayer
    ? resolveMatchMap(roomData?.gameState, roundNum)
    : {
        seed: singleSeed,
        mapId: singleOrder[Math.max(0, Math.min(2, roundNum - 1))],
        roundStartedAt: null,
      };

  const mapDef = buildMapDefinition(roundNum, difficulty, {
    mapId: activeMapInfo.mapId,
    seed: activeMapInfo.seed,
  });

  const [timeLeft, setTimeLeft] = useState(() => mapDef.duration);
  const [hud, setHud] = useState({ progress: 0, cpIndex: 0, anim: 'idle' });

  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const loadingMgrRef = useRef(null);
  const matchIdRef = useRef(roomData?.matchId || '');
  const rewardClaimedRef = useRef(false);

  useEffect(() => {
    if (!matchIdRef.current) {
      matchIdRef.current = `single_fall_${Date.now()}`;
    }
  }, []);

  // Sync round transitions from Host in Multiplayer
  useEffect(() => {
    if (!isMultiplayer || !mpRound) return;
    if (mpRound !== roundNum) {
      setRoundNum(mpRound);
      if (!myRoomPlayer?.eliminated) {
        setPhase('countdown');
        setCountdown(3);
      }
      const nextDef = buildMapDefinition(mpRound, difficulty, {
        mapId: resolveMatchMap(roomData?.gameState, mpRound).mapId,
        seed: roomData?.gameState?.seed,
      });
      setTimeLeft(nextDef.duration);
    }
  }, [isMultiplayer, mpRound, roundNum, myRoomPlayer?.eliminated, difficulty, roomData?.gameState]);

  const claimRewardOnce = useCallback(
    (won, finalProgress) => {
      if (rewardClaimedRef.current) return;
      rewardClaimedRef.current = true;
      const scoreEarned = won ? 260 : Math.max(40, Math.round(finalProgress * 1.5));
      const coinsEarned = won ? 180 : Math.max(25, Math.round(finalProgress * 0.8));

      recordMatchResult({
        matchId: matchIdRef.current,
        gameType: 'race',
        coinsEarned,
        scoreEarned,
        xpEarned: won ? 60 : 25,
        isWin: won,
        summary: won
          ? `Vô địch Tết Fall Challenge 3D (+${coinsEarned} xu)`
          : `Dừng bước ở Vòng ${roundNum} (+${coinsEarned} xu)`,
      });
    },
    [recordMatchResult, roundNum]
  );

  // Initialize & dispose Three.js Engine via MapLoadingManager (safe dispose + fallback)
  useEffect(() => {
    if (!containerRef.current) return;
    if (!loadingMgrRef.current) {
      loadingMgrRef.current = new MapLoadingManager((st) => setLoadingState(st));
    }

    const commonCallbacks = {
      roundNum,
      difficulty,
      quality,
      roundStartedAt: activeMapInfo.roundStartedAt,
      initialEliminated: Boolean(myRoomPlayer?.eliminated),
      initialPos: isResuming
        ? {
            x: myRoomPlayer?.x,
            y: myRoomPlayer?.y,
            z: myRoomPlayer?.z,
            ry: myRoomPlayer?.ry,
            cpIndex: myRoomPlayer?.cpIndex,
            progress: myRoomPlayer?.progress,
          }
        : null,
      onStateUpdate: (st) => setHud(st),
      onFinishRound: async (prog) => {
        if (roundNum === 3) {
          if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
            const winRef = ref(rtdb, `rooms/${roomData.code}/gameState/winnerUid`);
            const tx = await runTransaction(winRef, (curr) => (curr ? curr : currentPlayer.uid));
            const isFirstWinner = tx.snapshot.val() === currentPlayer.uid;
            if (isFirstWinner) {
              setPhase('champion');
              triggerFireworksBurst();
              claimRewardOnce(true, 100);
              onNotify?.('👑 CHÚC MỪNG! Bạn là người đầu tiên chạm Vương Miện Mai Vàng!', 'win');
            } else {
              setPhase('eliminated');
              claimRewardOnce(false, prog);
              onNotify?.('🥈 Đã có người chạm Vương Miện trước bạn một tích tắc!', 'info');
            }
          } else {
            setPhase('champion');
            triggerFireworksBurst();
            claimRewardOnce(true, 100);
            onNotify?.('👑 CHÚC MỪNG! Bạn đã chạm Vương Miện Mai Vàng & Vô Địch!', 'win');
          }
        } else {
          setPhase('qualified');
          audioEngine.playWin();
          triggerWinConfetti();
          onNotify?.(`🎉 Qua Vòng ${roundNum}! Chuẩn bị sang vòng tiếp theo!`, 'win');
        }

        if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
          update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
            progress: prog,
            finished: true,
            finishTime: Date.now(),
          });
        }
      },
      onEliminated: (finalProg = 0) => {
        setPhase('eliminated');
        claimRewardOnce(false, finalProg);
        onNotify?.('💥 Bạn đã rơi khỏi đấu trường và bị loại!', 'error');
        if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
          update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
            eliminated: true,
            finished: false,
          });
        }
      },
      onSyncTransmit: (payload) => {
        if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
          update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), payload);
        }
      },
    };

    const res = loadingMgrRef.current.transitionTo(
      () =>
        new TetFallEngine(containerRef.current, {
          ...commonCallbacks,
          mapId: activeMapInfo.mapId,
          seed: activeMapInfo.seed,
        }),
      () =>
        new TetFallEngine(containerRef.current, {
          ...commonCallbacks,
          mapId: null,
          seed: activeMapInfo.seed,
        })
    );

    engineRef.current = res.handle || null;

    return () => {
      loadingMgrRef.current?.disposeCurrent();
      engineRef.current = null;
    };
    // Re-init engine on roundNum, difficulty, quality, or mapId change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundNum, difficulty, quality, activeMapInfo.mapId]);

  // Update opponents in engine when RTDB updates
  useEffect(() => {
    if (!isMultiplayer || !engineRef.current || !roomData?.players) return;
    engineRef.current.syncOpponents(Object.values(roomData.players), currentPlayer?.uid);
  }, [isMultiplayer, roomData?.players, currentPlayer?.uid]);

  // Start physics when phase enters playing
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setStarted(phase === 'playing');
    }
  }, [phase]);

  // Countdown 3..2..1..GO
  useEffect(() => {
    if (phase !== 'countdown') return;
    const t = setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(0);
        setPhase('playing');
      } else {
        audioEngine.playClick();
        setCountdown((c) => c - 1);
      }
    }, 800);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Round Timer (synchronized with roundStartedAt in Multiplayer)
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setTimeout(() => {
      const nextRem =
        isMultiplayer && activeMapInfo.roundStartedAt
          ? Math.max(0, mapDef.duration - Math.floor((Date.now() - activeMapInfo.roundStartedAt) / 1000))
          : timeLeft - 1;

      if (nextRem <= 0) {
        setTimeLeft(0);
        if (roundNum === 2) {
          // Survived Round 2!
          setPhase('qualified');
          audioEngine.playWin();
          triggerWinConfetti();
          onNotify?.('🛡️ Sống sót thành công Vòng 2! Tiến vào Chung kết!', 'win');
        } else {
          setPhase('eliminated');
          audioEngine.playLose();
          claimRewardOnce(false, hud.progress);
          onNotify?.('⏰ Hết giờ vòng đấu!', 'error');
        }
      } else {
        setTimeLeft(nextRem);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft, roundNum, claimRewardOnce, hud.progress, onNotify, isMultiplayer, activeMapInfo.roundStartedAt, mapDef.duration]);

  const handleNextRound = async () => {
    audioEngine.playClick();
    const nextR = Math.min(3, roundNum + 1);
    if (isMultiplayer && rtdb && roomData?.code && roomData.hostId === currentPlayer?.uid) {
      const resetPlayers = {};
      Object.entries(roomData.players || {}).forEach(([uid, p]) => {
        resetPlayers[uid] = { ...p, finished: false, progress: 0, x: 0, y: 2.2, z: 6 };
      });
      await update(ref(rtdb, `rooms/${roomData.code}`), {
        players: resetPlayers,
        'gameState/round': nextR,
        'gameState/roundStartedAt': Date.now(),
      });
    } else if (!isMultiplayer) {
      setRoundNum(nextR);
      const nextMapId = singleOrder[nextR - 1];
      setTimeLeft(buildMapDefinition(nextR, difficulty, { mapId: nextMapId, seed: singleSeed }).duration);
      setCountdown(3);
      setPhase('countdown');
    }
  };

  const handleRestartSingle = (newDiff = difficulty, customMapId = null, customRound = 1) => {
    audioEngine.playClick();
    const newSeed = generateMatchSeed();
    const nextOrder = pickRandomMatchMaps(newSeed);
    if (customMapId) {
      nextOrder[customRound - 1] = customMapId;
    }
    matchIdRef.current = `single_fall_${Date.now()}`;
    rewardClaimedRef.current = false;
    setSingleSeed(newSeed);
    setSingleOrder(nextOrder);
    setDifficulty(newDiff);
    setRoundNum(customRound);
    setTimeLeft(buildMapDefinition(customRound, newDiff, { mapId: nextOrder[customRound - 1], seed: newSeed }).duration);
    setCountdown(3);
    setPhase('countdown');
  };

  const currentTypePool = getMapsByType(
    roundNum === 1 ? MAP_TYPES.RACE : roundNum === 2 ? MAP_TYPES.SURVIVAL : MAP_TYPES.FINAL
  );

  const playersList = isMultiplayer ? Object.values(roomData.players || {}) : [];
  const aliveCount = isMultiplayer ? playersList.filter((p) => !p.eliminated).length : 1;
  const isHost = isMultiplayer && roomData.hostId === currentPlayer?.uid;

  return (
    <div className="container page-transition" style={{ padding: '16px 16px 56px' }}>
      <GameHeader
        title="Tết Fall Challenge 3D"
        icon="👑"
        instructions="Di chuyển bằng WASD / Phím mũi tên (hoặc Joystick trên điện thoại), kéo chuột để xoay góc nhìn, Space để Nhảy, Shift/E để Lao người (Dive). Vượt qua 3 vòng: Vòng 1 Đua vượt chướng ngại → Vòng 2 Sinh tồn sàn biến mất → Vòng 3 Chung kết chạm Vương Miện Mai Vàng!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        {!isMultiplayer &&
          Object.entries(DIFFICULTY_PRESETS).map(([k, cfg]) => (
            <button
              key={k}
              onClick={() => handleRestartSingle(k, activeMapInfo.mapId, roundNum)}
              className={`btn-tet ${difficulty === k ? 'btn-gold' : 'btn-outline-gold'}`}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {cfg.label}
            </button>
          ))}

        {!isMultiplayer && (
          <select
            value={activeMapInfo.mapId}
            onChange={(e) => handleRestartSingle(difficulty, e.target.value, roundNum)}
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              background: '#380208',
              color: '#ffe270',
              border: '1px solid #f5c542',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
            aria-label="Chọn bản đồ"
          >
            {currentTypePool.map((m) => (
              <option key={m.id} value={m.id}>
                🗺️ {m.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={quality}
          onChange={(e) => setQuality(e.target.value)}
          style={{
            padding: '6px 12px',
            borderRadius: '999px',
            background: '#380208',
            color: '#fde68a',
            border: '1px solid rgba(245,197,66,0.45)',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
          aria-label="Chất lượng đồ họa"
        >
          {Object.entries(QUALITY_PRESETS).map(([qk, qcfg]) => (
            <option key={qk} value={qk}>
              ⚙️ Đồ họa: {qcfg.label}
            </option>
          ))}
        </select>
      </div>

      {loadingState.status === 'error' && (
        <div className="tet-card" style={{ padding: '12px', marginBottom: '12px', color: '#fca5a5', textAlign: 'center' }}>
          Lỗi tải bản đồ: {loadingState.error}
        </div>
      )}

      {/* Top HUD Bar */}
      <div
        className="tet-card"
        style={{
          padding: '12px 16px',
          marginBottom: '12px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, color: '#ffe270', fontSize: '0.96rem' }}>{mapDef.title}</div>
          <div style={{ fontSize: '0.78rem', color: '#fde68a' }}>{mapDef.subtitle}</div>
        </div>
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', fontSize: '0.88rem', fontWeight: 700 }}>
          <span style={{ color: '#86efac', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Users size={15} /> Còn sống: {aliveCount}{isMultiplayer ? `/${playersList.length}` : ''}
          </span>
          <span style={{ color: '#ffe270' }}>🏁 {hud.progress}%</span>
          <span style={{ color: timeLeft <= 10 ? '#fca5a5' : '#fde68a', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Clock size={15} /> {timeLeft}s
          </span>
        </div>
      </div>

      {/* 3D Viewport Container */}
      <div
        className="tet-card"
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(360px, 60vh, 540px)',
          overflow: 'hidden',
          padding: 0,
        }}
      >
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

        {/* Mobile / Touch Controls Overlay */}
        {phase === 'playing' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              padding: '16px',
              zIndex: 5,
            }}
          >
            <div style={{ pointerEvents: 'auto' }}>
              <VirtualJoystick
                onMove={(x, z) => {
                  engineRef.current?.setJoystickInput(x, z);
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', pointerEvents: 'auto' }}>
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  engineRef.current?.triggerDive();
                }}
                onClick={() => engineRef.current?.triggerDive()}
                className="btn-tet btn-red"
                style={{ width: '64px', height: '64px', borderRadius: '50%', padding: 0, flexDirection: 'column', gap: '2px', fontSize: '0.72rem' }}
              >
                <Zap size={20} /> Lao
              </button>
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  engineRef.current?.triggerJump();
                }}
                onClick={() => engineRef.current?.triggerJump()}
                className="btn-tet btn-gold"
                style={{ width: '72px', height: '72px', borderRadius: '50%', padding: 0, flexDirection: 'column', gap: '2px', fontSize: '0.76rem' }}
              >
                <ArrowUp size={22} /> Nhảy
              </button>
            </div>
          </div>
        )}

        {/* Countdown Overlay */}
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
            <div style={{ color: '#fde68a', fontWeight: 700, marginBottom: '6px' }}>{mapDef.title}</div>
            <div className="font-display text-gold-gradient" style={{ fontSize: '4.5rem', fontWeight: 800 }}>
              {countdown > 0 ? countdown : 'CHẠY!'}
            </div>
          </div>
        )}

        {/* Qualified / Eliminated / Champion Overlays */}
        {(phase === 'qualified' || phase === 'eliminated' || phase === 'champion') && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(24, 2, 5, 0.88)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              textAlign: 'center',
              zIndex: 10,
            }}
          >
            {phase === 'champion' ? (
              <Crown size={54} color="#facc15" style={{ marginBottom: '8px' }} />
            ) : (
              <Trophy size={48} color={phase === 'qualified' ? '#86efac' : '#fca5a5'} style={{ marginBottom: '8px' }} />
            )}

            <h2 className="font-display text-gold-gradient" style={{ fontSize: '2rem', marginBottom: '6px' }}>
              {phase === 'champion'
                ? 'NHÀ VÔ ĐỊCH VƯƠNG MIỆN MAI VÀNG!'
                : phase === 'qualified'
                  ? `HOÀN THÀNH VÒNG ${roundNum}!`
                  : 'ĐÃ BỊ LOẠI!'}
            </h2>
            <p style={{ color: '#fde68a', marginBottom: '16px', maxWidth: '420px' }}>
              {phase === 'champion'
                ? 'Bạn đã vượt qua mọi thử thách 3D để chạm tay vào Vương Miện Mai Vàng Tết 2027!'
                : phase === 'qualified'
                  ? 'Xuất sắc! Chuẩn bị bước vào thử thách tiếp theo.'
                  : 'Rất tiếc, bạn đã rơi khỏi đấu trường hoặc hết thời gian vòng đấu.'}
            </p>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {phase === 'qualified' && (!isMultiplayer || isHost) && (
                <button onClick={handleNextRound} className="btn-tet btn-gold">
                  Sang Vòng {roundNum + 1} →
                </button>
              )}
              {phase === 'qualified' && isMultiplayer && !isHost && (
                <span style={{ color: '#ffe270', fontWeight: 600 }}>Đang chờ chủ phòng chuyển vòng...</span>
              )}

              {!isMultiplayer && (phase === 'eliminated' || phase === 'champion') && (
                <button onClick={() => handleRestartSingle(difficulty)} className="btn-tet btn-gold">
                  <RotateCcw size={17} /> Chơi Lại Từ Vòng 1
                </button>
              )}

              {isMultiplayer && (phase === 'eliminated' || phase === 'champion') && (
                <>
                  {isHost && (
                    <button onClick={resetRoomToLobby} className="btn-tet btn-gold">
                      <RotateCcw size={17} /> Về Phòng Chờ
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
    </div>
  );
}
