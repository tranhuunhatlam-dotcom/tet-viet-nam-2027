import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Pause,
  Play,
  RefreshCw,
  ChefHat,
  Hand,
  Utensils,
  BookOpen,
  Clock,
  Flame,
  Trophy,
  RotateCcw,
  Users,
  AlertTriangle,
  Sparkles,
  Monitor,
} from 'lucide-react';
import GameHeader from '../../components/GameHeader';
import { usePlayer } from '../../context/PlayerContext';
import { useRoom } from '../../context/RoomContext';
import { TetKitchenEngine } from './kitchenEngine';
import { getAllRecipes, INGREDIENTS } from './kitchenRecipes';
import { MATCH_DURATION_SEC } from './kitchenOrders';
import {
  syncKitchenStation,
  deliverDishTransaction,
  expireOrdersTransaction,
  syncLocalChefState,
} from './kitchenMultiplayer';
import { triggerFireworksBurst } from '../../utils/effects';
import { audioEngine } from '../../utils/audio';

function KitchenJoystick({ onMove }) {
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
        width: '100px',
        height: '100px',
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
          width: '38px',
          height: '38px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #ffe270, #f59e0b)',
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function TetKitchenGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();

  const isMultiplayer = Boolean(
    roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing') && roomData.gameType === 'kitchen'
  );
  const isHost = Boolean(isMultiplayer && currentPlayer?.uid && roomData?.hostId === currentPlayer.uid);

  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const resultRecordedRef = useRef(false);
  const lastEventTsRef = useRef(0);
  const lastExpireCheckRef = useRef(0);

  const [started, setStarted] = useState(isMultiplayer);
  const [paused, setPaused] = useState(!isMultiplayer);
  const [quality, setQuality] = useState('medium');
  const [showRecipes, setShowRecipes] = useState(true);
  const [bannerEvent, setBannerEvent] = useState(null);

  const [hud, setHud] = useState({
    activeChefIndex: 0,
    heldItem: null,
    nearbyStation: null,
    score: 0,
    deliveredCount: 0,
    timeLeft: MATCH_DURATION_SEC,
    matchEnded: false,
    orders: [],
    combo: 0,
    maxCombo: 0,
    completedOrders: 0,
    failedOrders: 0,
    hasBurntStation: false,
    feedback: 'Sẵn sàng vào Bếp Tết 2027!',
    lastEvent: null,
  });

  const sortedPlayers = useMemo(() => {
    if (!isMultiplayer || !roomData?.players) return [];
    return Object.values(roomData.players).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
  }, [isMultiplayer, roomData?.players]);

  const myColorIndex = useMemo(() => {
    if (!isMultiplayer || !currentPlayer?.uid) return 0;
    const idx = sortedPlayers.findIndex((p) => p.uid === currentPlayer.uid);
    return idx >= 0 ? idx : 0;
  }, [isMultiplayer, sortedPlayers, currentPlayer?.uid]);

  const [soloSeed, setSoloSeed] = useState(() => `KITCHEN_${Date.now()}`);
  const matchSeed = isMultiplayer
    ? roomData?.gameState?.seed || `ROOM_${roomData?.code}`
    : soloSeed;

  // Initialize Three.js Engine
  useEffect(() => {
    if (!containerRef.current) return;
    resultRecordedRef.current = false;

    const engine = new TetKitchenEngine(containerRef.current, {
      mode: isMultiplayer ? 'multi' : 'single',
      seed: matchSeed,
      quality,
      chefColorIndex: myColorIndex,
      roundStartedAt: isMultiplayer ? roomData?.gameState?.roundStartedAt || Date.now() : null,
      durationSec: isMultiplayer ? roomData?.gameState?.durationSec || MATCH_DURATION_SEC : MATCH_DURATION_SEC,
      onHudUpdate: (snapshot) => setHud(snapshot),
      onStationMutated: isMultiplayer
        ? (st) => {
            syncKitchenStation(roomData.code, st, currentPlayer?.uid);
          }
        : null,
      onMultiplayerDeliver: isMultiplayer
        ? async (dishItem) => {
            const res = await deliverDishTransaction(
              roomData.code,
              dishItem.recipeId,
              matchSeed,
              currentPlayer?.uid
            );
            if (res.ok) {
              audioEngine.playWin();
              setBannerEvent({
                type: 'deliver_ok',
                text: `🎉 +${res.pointsEarned}đ (${dishItem.name})${res.combo >= 2 ? ` • Combo x${res.combo}` : ''}`,
                ts: Date.now(),
              });
            } else {
              audioEngine.playLose();
              setBannerEvent({
                type: 'deliver_fail',
                text: `❌ ${res.reason}`,
                ts: Date.now(),
              });
            }
          }
        : null,
      onLocalChefSync: isMultiplayer
        ? (chefPayload) => {
            if (currentPlayer?.uid && roomData?.code) {
              syncLocalChefState(roomData.code, currentPlayer.uid, chefPayload);
            }
          }
        : null,
    });

    if (!isMultiplayer) {
      engine.setPaused(true);
    }
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [isMultiplayer, roomData?.code, matchSeed, myColorIndex]);

  // Apply Graphics Quality changes dynamically
  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality]);

  // Sync Firebase RTDB gameState -> Local Engine (Multiplayer)
  useEffect(() => {
    if (!isMultiplayer || !engineRef.current || !roomData?.gameState) return;
    const gs = roomData.gameState;
    if (gs.roundStartedAt) {
      engineRef.current.setMultiplayerClock(gs.roundStartedAt, gs.durationSec || MATCH_DURATION_SEC);
    }
    if (gs.stations) {
      engineRef.current.applyRemoteStations(gs.stations);
    }
    if (gs.ordersState) {
      engineRef.current.applyRemoteOrders(gs.ordersState);
    }
  }, [isMultiplayer, roomData?.gameState]);

  // Sync Remote Players -> 3D Engine (Multiplayer)
  useEffect(() => {
    if (!isMultiplayer || !engineRef.current) return;
    const remotes = sortedPlayers
      .map((p, idx) => ({ ...p, colorIndex: idx }))
      .filter((p) => p.uid !== currentPlayer?.uid);
    engineRef.current.updateRemotePlayers(remotes);
  }, [isMultiplayer, sortedPlayers, currentPlayer?.uid]);

  // Host handles order expiration atomically in Multiplayer
  useEffect(() => {
    if (!isMultiplayer || !isHost || hud.matchEnded) return;
    const now = Date.now();
    if (now - lastExpireCheckRef.current < 800) return;
    const expiredIds = hud.orders.filter((o) => o.remainingSec <= 0.15).map((o) => o.orderId);
    if (expiredIds.length > 0) {
      lastExpireCheckRef.current = now;
      expireOrdersTransaction(roomData.code, expiredIds, matchSeed);
    }
  }, [isMultiplayer, isHost, hud.orders, hud.matchEnded, roomData?.code, matchSeed]);

  // Delivery / Burnt Event Banners
  useEffect(() => {
    if (!hud.lastEvent || hud.lastEvent.ts === lastEventTsRef.current) return;
    lastEventTsRef.current = hud.lastEvent.ts;
    if (hud.lastEvent.type === 'deliver_ok') {
      setBannerEvent({
        type: 'deliver_ok',
        text: `🎉 Giao ${hud.lastEvent.dishName} thành công! +${hud.lastEvent.points}đ${hud.lastEvent.combo >= 2 ? ` • Combo x${hud.lastEvent.combo}` : ''}`,
        ts: hud.lastEvent.ts,
      });
    } else if (hud.lastEvent.type === 'deliver_fail') {
      setBannerEvent({
        type: 'deliver_fail',
        text: `❌ ${hud.lastEvent.text}`,
        ts: hud.lastEvent.ts,
      });
    }
  }, [hud.lastEvent]);

  useEffect(() => {
    if (!bannerEvent) return;
    const t = setTimeout(() => setBannerEvent(null), 2600);
    return () => clearTimeout(t);
  }, [bannerEvent]);

  // Record Match Result once when match ends + trigger fireworks
  useEffect(() => {
    if (!hud.matchEnded || resultRecordedRef.current) return;
    resultRecordedRef.current = true;

    const won = hud.completedOrders > 0;
    if (won) {
      triggerFireworksBurst();
      audioEngine.playWin();
    }

    if (recordMatchResult) {
      const matchId = isMultiplayer
        ? roomData?.matchId || `kitchen_${roomData?.code}_${roomData?.startedAt}`
        : `kitchen_solo_${Date.now()}`;
      recordMatchResult({
        gameType: 'kitchen',
        score: hud.score,
        won,
        mode: isMultiplayer ? 'multi' : 'solo',
        matchId,
      }).then((res) => {
        if (res?.ok && onNotify && !res.skipped) {
          onNotify(`🍳 Hoàn thành ca bếp! +${res.earnedCoins || 0} xu • +${res.earnedXp || 0} XP`, 'win');
        }
      });
    }
  }, [hud.matchEnded, hud.score, hud.completedOrders, isMultiplayer, roomData?.matchId, roomData?.code, roomData?.startedAt, recordMatchResult, onNotify]);

  const handleStartMatch = () => {
    audioEngine.playClick();
    setStarted(true);
    setPaused(false);
    engineRef.current?.setPaused(false);
  };

  const togglePause = () => {
    if (hud.matchEnded || isMultiplayer) return;
    audioEngine.playClick();
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleReplay = () => {
    audioEngine.playClick();
    resultRecordedRef.current = false;
    setPaused(false);
    setStarted(true);
    const nextSeed = `KITCHEN_${Date.now()}`;
    setSoloSeed(nextSeed);
    engineRef.current?.resetMatch(nextSeed);
  };

  const recipes = getAllRecipes();

  return (
    <div className="container page-transition" style={{ padding: '16px 16px 56px' }}>
      <GameHeader
        title="Tết Kitchen Battle 3D"
        icon="🍳"
        instructions={
          isMultiplayer
            ? 'Co-op 2–4 người: WASD/Mũi tên di chuyển, Space/E Lấy hoặc Đặt đồ, F Thái trên thớt. Phối hợp hoàn thành thật nhiều món Tết trước khi hết 180 giây!'
            : 'PC: WASD/Mũi tên di chuyển, Space/E Lấy hoặc Đặt đồ, F Thái trên thớt, Tab đổi giữa 2 đầu bếp Solo. Mobile: Joystick và 3 nút thao tác.'
        }
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={isMultiplayer ? () => { leaveRoom(); onBackHome?.(); } : onBackHome}
      />

      {/* Multiplayer Co-op Status Bar */}
      {isMultiplayer && (
        <div
          className="tet-card"
          style={{
            padding: '10px 14px',
            marginBottom: '10px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffe270', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Users size={15} /> Phòng {roomData.code} ({sortedPlayers.length} đầu bếp)
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {sortedPlayers.map((p) => (
              <span
                key={p.uid}
                style={{
                  fontSize: '0.78rem',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: p.online === false ? 'rgba(127,29,29,0.5)' : 'rgba(245,197,66,0.18)',
                  border: '1px solid rgba(245,197,66,0.35)',
                  color: p.online === false ? '#fca5a5' : '#fde68a',
                }}
              >
                {p.avatar} {p.name} {p.heldItem ? `(${p.heldItem.icon})` : ''} {p.online === false ? '• Mất kết nối' : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Top HUD: Timer, Chef, Score, Combo, Quality */}
      <div
        className="tet-card"
        style={{
          padding: '12px 16px',
          marginBottom: '10px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.88rem' }}>
          <span
            style={{
              padding: '4px 12px',
              borderRadius: '999px',
              background: hud.timeLeft <= 20 ? 'rgba(239,68,68,0.35)' : 'rgba(245,197,66,0.2)',
              color: hud.timeLeft <= 20 ? '#fca5a5' : '#ffe270',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <Clock size={15} /> {formatClock(hud.timeLeft)}
          </span>
          {!isMultiplayer && (
            <span style={{ fontWeight: 800, color: '#ffe270' }}>
              👨‍🍳 Bếp {hud.activeChefIndex + 1}
            </span>
          )}
          <span style={{ color: '#fde68a' }}>
            Cầm: <strong>{hud.heldItem ? `${hud.heldItem.icon} ${hud.heldItem.name}` : 'Trống'}</strong>
          </span>
          <span style={{ color: '#86efac', fontWeight: 800 }}>⭐ {hud.score}đ</span>
          {hud.combo >= 2 && (
            <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'rgba(249,115,22,0.3)', color: '#fdba74', fontWeight: 800, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <Flame size={13} /> Combo x{hud.combo}
            </span>
          )}
          <span style={{ fontSize: '0.82rem', color: '#fde68a' }}>
            ✓ {hud.completedOrders} • ✕ {hud.failedOrders}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: '#fde68a' }}>
            <Monitor size={14} />
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              aria-label="Chất lượng đồ họa"
              style={{ padding: '4px 8px', borderRadius: '8px', background: '#380208', color: '#ffe270', border: '1px solid rgba(245,197,66,0.4)', fontSize: '0.78rem' }}
            >
              <option value="low">Đồ họa: Thấp</option>
              <option value="medium">Đồ họa: Vừa</option>
              <option value="high">Đồ họa: Cao</option>
            </select>
          </div>
          <button
            onClick={() => setShowRecipes((v) => !v)}
            className="btn-tet btn-outline-gold"
            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
          >
            <BookOpen size={15} /> {showRecipes ? 'Ẩn Công Thức' : 'Công Thức'}
          </button>
          {!isMultiplayer && (
            <button
              onClick={togglePause}
              disabled={hud.matchEnded || !started}
              className="btn-tet btn-gold"
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
              {paused ? 'Tiếp tục' : 'Tạm dừng'}
            </button>
          )}
        </div>
      </div>

      {/* Active Orders Queue (Max 3) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '10px',
          marginBottom: '10px',
        }}
      >
        {hud.orders.map((ord) => {
          const pct = Math.max(0, Math.min(100, Math.round((ord.remainingSec / ord.durationSec) * 100)));
          const urgent = ord.remainingSec <= 12;
          return (
            <div
              key={ord.orderId}
              className="tet-card"
              style={{
                padding: '10px 14px',
                borderColor: urgent ? '#ef4444' : 'rgba(245,197,66,0.45)',
                background: urgent ? 'rgba(153, 27, 27, 0.88)' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontWeight: 800, color: '#ffe270', fontSize: '0.92rem' }}>
                  {ord.icon} {ord.name}
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: urgent ? '#fca5a5' : '#86efac' }}>
                  +{ord.basePoints}đ • {Math.ceil(ord.remainingSec)}s
                </span>
              </div>
              <div style={{ height: '6px', background: 'rgba(255,255,255,0.14)', borderRadius: '999px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: urgent ? '#ef4444' : pct > 50 ? '#22c55e' : '#f59e0b',
                    transition: 'width 0.15s linear',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Feedback, Burnt Alert & Nearby Station Bar */}
      <div
        className="tet-card"
        style={{
          padding: '9px 16px',
          marginBottom: '10px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.85rem',
        }}
      >
        <div style={{ color: '#ffe270', fontWeight: 600 }}>{hud.feedback}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {hud.hasBurntStation && (
            <span style={{ padding: '2px 10px', borderRadius: '999px', background: 'rgba(239,68,68,0.35)', color: '#fca5a5', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <AlertTriangle size={14} /> Có bếp bị cháy!
            </span>
          )}
          {hud.nearbyStation && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#86efac', fontWeight: 700 }}>
                📍 {hud.nearbyStation.label} ({hud.nearbyStation.state})
              </span>
              {hud.nearbyStation.progress > 0 && hud.nearbyStation.progress < 1 && (
                <div style={{ width: '80px', height: '8px', background: 'rgba(255,255,255,0.15)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.round(hud.nearbyStation.progress * 100)}%`, height: '100%', background: '#f59e0b' }} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3D Kitchen Viewport */}
      <div
        className="tet-card"
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(350px, 54vh, 500px)',
          overflow: 'hidden',
          padding: 0,
          marginBottom: '14px',
        }}
      >
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

        {/* Delivery / Combo Floating Banner */}
        {bannerEvent && (
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '8px 18px',
              borderRadius: '999px',
              background: bannerEvent.type === 'deliver_ok' ? 'rgba(22, 163, 74, 0.92)' : 'rgba(185, 28, 28, 0.92)',
              border: '1px solid #f5c542',
              color: '#fff8eb',
              fontWeight: 800,
              fontSize: '0.9rem',
              zIndex: 8,
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              whiteSpace: 'nowrap',
            }}
          >
            {bannerEvent.text}
          </div>
        )}

        {/* Touch Controls Overlay */}
        {started && !paused && !hud.matchEnded && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              padding: '14px',
              zIndex: 5,
            }}
          >
            <div style={{ pointerEvents: 'auto' }}>
              <KitchenJoystick onMove={(x, z) => engineRef.current?.setJoystickInput(x, z)} />
            </div>
            <div style={{ display: 'flex', gap: '8px', pointerEvents: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {!isMultiplayer && (
                <button
                  onClick={() => engineRef.current?.triggerSwitchChef()}
                  className="btn-tet btn-outline-gold"
                  style={{ width: '58px', height: '58px', borderRadius: '50%', padding: 0, flexDirection: 'column', fontSize: '0.68rem' }}
                >
                  <RefreshCw size={17} /> Đổi
                </button>
              )}
              <button
                onClick={() => engineRef.current?.triggerWork()}
                className="btn-tet btn-red"
                style={{ width: '62px', height: '62px', borderRadius: '50%', padding: 0, flexDirection: 'column', fontSize: '0.7rem' }}
              >
                <Utensils size={18} /> Thái
              </button>
              <button
                onClick={() => engineRef.current?.triggerPickupOrPlace()}
                className="btn-tet btn-gold"
                style={{ width: '66px', height: '66px', borderRadius: '50%', padding: 0, flexDirection: 'column', fontSize: '0.72rem' }}
              >
                <Hand size={19} /> Cầm/Đặt
              </button>
            </div>
          </div>
        )}

        {/* Start Screen Overlay (Single Player) */}
        {!started && !hud.matchEnded && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(24,2,5,0.88)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 11,
              gap: '12px',
              padding: '20px',
              textAlign: 'center',
            }}
          >
            <ChefHat size={48} color="#f5c542" />
            <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.85rem' }}>
              Tết Kitchen Battle 3D
            </h2>
            <p style={{ color: '#fde68a', maxWidth: '460px', fontSize: '0.9rem', lineHeight: 1.5 }}>
              Điều khiển 2 đầu bếp phối hợp lấy nguyên liệu, thái trên thớt, nấu nồi/chảo, xếp ra đĩa và giao đúng đơn hàng trong 180 giây!
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.8rem', color: '#ffe270' }}>
              <span style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(245,197,66,0.14)' }}>WASD / Mũi tên: Di chuyển</span>
              <span style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(245,197,66,0.14)' }}>Space / E: Cầm & Đặt</span>
              <span style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(245,197,66,0.14)' }}>F: Thái nguyên liệu</span>
              <span style={{ padding: '4px 10px', borderRadius: '8px', background: 'rgba(245,197,66,0.14)' }}>Tab: Đổi đầu bếp</span>
            </div>
            <button onClick={handleStartMatch} className="btn-tet btn-gold" style={{ marginTop: '6px', padding: '12px 28px', fontSize: '1rem' }}>
              <Sparkles size={18} /> Bắt Đầu Ca Bếp 180s
            </button>
          </div>
        )}

        {started && paused && !hud.matchEnded && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(24,2,5,0.78)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10,
              gap: '12px',
            }}
          >
            <ChefHat size={48} color="#f5c542" />
            <div className="font-display text-gold-gradient" style={{ fontSize: '1.8rem' }}>
              Đang Tạm Dừng Bếp Tết
            </div>
            <button onClick={togglePause} className="btn-tet btn-gold">
              <Play size={17} /> Tiếp Tục Nấu
            </button>
          </div>
        )}

        {hud.matchEnded && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(24,2,5,0.9)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 12,
              padding: '20px',
              textAlign: 'center',
            }}
          >
            <Trophy size={50} color="#f5c542" style={{ marginBottom: '8px' }} />
            <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.9rem', marginBottom: '8px' }}>
              {hud.completedOrders > 0 ? 'Hoàn Thành Ca Bếp Tết!' : 'Hết Giờ Ca Bếp Tết!'}
            </h2>
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '16px', color: '#fde68a' }}>
              <div>Tổng điểm: <strong style={{ color: '#ffe270', fontSize: '1.2rem' }}>{hud.score}</strong></div>
              <div>Đơn thành công: <strong style={{ color: '#86efac' }}>{hud.completedOrders}</strong></div>
              <div>Đơn thất bại: <strong style={{ color: '#fca5a5' }}>{hud.failedOrders}</strong></div>
              <div>Combo cao nhất: <strong style={{ color: '#fdba74' }}>x{hud.maxCombo}</strong></div>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {!isMultiplayer ? (
                <button onClick={handleReplay} className="btn-tet btn-gold">
                  <RotateCcw size={17} /> Chơi Lại Trận Mới
                </button>
              ) : (
                <>
                  {isHost && (
                    <button onClick={resetRoomToLobby} className="btn-tet btn-gold">
                      <RotateCcw size={17} /> Quay Lại Phòng Chờ
                    </button>
                  )}
                  <button onClick={() => { leaveRoom(); onBackHome?.(); }} className="btn-tet btn-outline-gold">
                    Rời Phòng
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recipes Guide */}
      {showRecipes && (
        <div className="tet-card" style={{ padding: '16px 20px' }}>
          <h3 style={{ fontSize: '1.02rem', color: '#ffe270', marginBottom: '10px' }}>
            📖 Sổ Tay 6 Món Ăn Tết
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {recipes.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'rgba(42, 4, 8, 0.65)',
                  border: '1px solid rgba(245, 197, 66, 0.25)',
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ fontWeight: 800, color: '#ffe270', marginBottom: '4px' }}>
                  {r.icon} {r.name} (+{r.basePoints}đ)
                </div>
                <div style={{ color: '#fde68a' }}>
                  {r.ingredients.map((id) => `${INGREDIENTS[id]?.icon || ''} ${INGREDIENTS[id]?.name || id}`).join(' + ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
