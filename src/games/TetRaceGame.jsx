import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Shield,
  Zap,
  Magnet,
  Trophy,
  Clock,
  Heart,
  Flame,
} from 'lucide-react';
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
  { type: 'firecracker', emoji: '🧨', label: 'Pháo Tết', dodge: 'jump' },
];

const POWERUPS = [
  { type: 'lixi', emoji: '🧧', label: 'Lì xì tăng tốc' },
  { type: 'shield', emoji: '🛡️', label: 'Khiên bảo vệ' },
  { type: 'magnet', emoji: '🧲', label: 'Nam châm xu' },
  { type: 'coin', emoji: '🪙', label: 'Xu vàng' },
];

const DIFFICULTIES = {
  easy: { label: 'Dễ', baseSpeed: 0.42, spawnTicks: 34, speedRamp: 0.0014 },
  normal: { label: 'Trung bình', baseSpeed: 0.56, spawnTicks: 26, speedRamp: 0.0022 },
  hard: { label: 'Khó', baseSpeed: 0.72, spawnTicks: 20, speedRamp: 0.0032 },
};

// Deterministic seeded PRNG so all players in the same multiplayer room get the exact same track layout
function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function nextRandom() {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export default function TetRaceGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const myRoomPlayer = isMultiplayer && currentPlayer ? roomData.players?.[currentPlayer.uid] : null;
  const initialProgress = myRoomPlayer?.progress || 0;

  const [difficulty, setDifficulty] = useState(roomData?.level || 'normal');
  const [countdown, setCountdown] = useState(initialProgress > 0 ? 0 : 3);
  const [phase, setPhase] = useState(
    myRoomPlayer?.finished
      ? 'finished'
      : myRoomPlayer?.eliminated
        ? 'lost'
        : initialProgress > 0
          ? 'racing'
          : 'countdown'
  );

  const [hud, setHud] = useState({
    progress: initialProgress,
    coins: 0,
    score: 0,
    lives: 3,
    combo: 0,
    elapsed: 0,
    shield: false,
    boost: false,
    magnet: false,
  });

  const canvasRef = useRef(null);
  const touchStartRef = useRef(null);
  const matchIdRef = useRef(roomData?.matchId || 'single_race_default');
  const opponentsRef = useRef([]);

  const gameRef = useRef({
    lane: myRoomPlayer?.lane ?? 1,
    visualLane: myRoomPlayer?.lane ?? 1,
    action: 'run', // run | jump | slide
    actionTimer: 0,
    progress: initialProgress,
    coins: 0,
    score: 0,
    combo: 0,
    lives: 3,
    invulnUntil: 0,
    shield: false,
    boostUntil: 0,
    magnetUntil: 0,
    elapsed: 0,
    scrollOffset: 0,
    tick: 0,
    ended: Boolean(myRoomPlayer?.finished || myRoomPlayer?.eliminated),
    entities: [],
    rng: createSeededRng(roomData?.matchId || 'single_race_default'),
  });

  // Keep opponents synced for Canvas rendering
  useEffect(() => {
    if (!isMultiplayer || !roomData?.players) {
      opponentsRef.current = [];
      return;
    }
    opponentsRef.current = Object.values(roomData.players).filter(
      (p) => p.uid !== currentPlayer?.uid
    );
  }, [isMultiplayer, roomData?.players, currentPlayer?.uid]);

  useEffect(() => {
    if (!isMultiplayer) {
      const id = `single_race_${Date.now()}`;
      matchIdRef.current = id;
      gameRef.current.rng = createSeededRng(id);
    } else if (roomData?.matchId) {
      matchIdRef.current = roomData.matchId;
      gameRef.current.rng = createSeededRng(roomData.matchId);
    }
  }, [isMultiplayer, roomData?.matchId]);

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
    }, 800);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Elapsed timer
  useEffect(() => {
    if (phase !== 'racing') return;
    const timer = setInterval(() => {
      if (isMultiplayer && roomData?.startedAt) {
        gameRef.current.elapsed = Math.max(0, Math.floor((Date.now() - roomData.startedAt) / 1000) - 2);
      } else {
        gameRef.current.elapsed += 1;
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, isMultiplayer, roomData?.startedAt]);

  const triggerAction = useCallback((act) => {
    const g = gameRef.current;
    if (g.ended) return;
    if (act === 'left') {
      if (g.lane > 0) {
        g.lane -= 1;
        audioEngine.playClick();
      }
    } else if (act === 'right') {
      if (g.lane < 2) {
        g.lane += 1;
        audioEngine.playClick();
      }
    } else if (act === 'jump') {
      if (g.action !== 'jump') {
        g.action = 'jump';
        g.actionTimer = 38;
        audioEngine.playJump();
      }
    } else if (act === 'slide') {
      if (g.action !== 'slide') {
        g.action = 'slide';
        g.actionTimer = 38;
        audioEngine.playSlide();
      }
    }
  }, []);

  // Keyboard controls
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

  // Finish handler
  const finishRace = useCallback(
    (won) => {
      const g = gameRef.current;
      if (g.ended) return;
      g.ended = true;
      setPhase(won ? 'finished' : 'lost');

      const finalScore = Math.min(
        500,
        (won ? 120 : 30) + g.score + g.coins + (won ? Math.max(0, 60 - g.elapsed) : 0)
      );
      const earnedCoins = Math.min(300, (won ? 80 : 20) + g.coins);

      if (won) {
        audioEngine.playWin();
        triggerWinConfetti();
      } else {
        audioEngine.playLose();
      }

      if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
        update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
          progress: Math.round(g.progress),
          lane: g.lane,
          action: 'run',
          score: finalScore,
          finished: won,
          eliminated: !won,
          finishTime: Date.now(),
        });
      }

      recordMatchResult({
        matchId: matchIdRef.current,
        gameType: 'race',
        coinsEarned: earnedCoins,
        scoreEarned: finalScore,
        xpEarned: won ? 45 : 20,
        isWin: won,
        summary: won
          ? `Về đích Đường Đua (${g.elapsed}s, +${earnedCoins} xu)`
          : `Hết mạng ở ${Math.round(g.progress)}% (+${earnedCoins} xu)`,
      });

      onNotify?.(
        won
          ? `🏁 Về đích sau ${g.elapsed}s! Nhận +${earnedCoins} xu & +${finalScore} điểm!`
          : `💥 Hết 3 mạng tim ở ${Math.round(g.progress)}%! Nhận +${earnedCoins} xu tham gia.`,
        won ? 'win' : 'error'
      );
    },
    [isMultiplayer, currentPlayer, roomData?.code, recordMatchResult, onNotify]
  );

  // 60FPS Canvas Game Loop + Physics + Perspective Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const diffCfg = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;

    const getLaneX = (laneVal, zDepth, width) => {
      // Perspective narrowing toward horizon (zDepth: 0 = horizon, 1 = player bottom)
      const roadHalfBottom = width * 0.38;
      const roadHalfTop = width * 0.14;
      const roadHalf = roadHalfTop + (roadHalfBottom - roadHalfTop) * zDepth;
      const center = width * 0.5;
      const laneOffset = (laneVal - 1) * (roadHalf * 0.66);
      return center + laneOffset;
    };

    const renderFrame = () => {
      const g = gameRef.current;
      const W = canvas.width;
      const H = canvas.height;
      const now = Date.now();

      // Update game physics only while racing
      if (phase === 'racing' && !g.ended) {
        g.tick += 1;
        const isBoost = now < g.boostUntil;
        const isMagnet = now < g.magnetUntil;
        const isInvuln = now < g.invulnUntil;

        const speedMultiplier = isBoost ? 1.55 : 1 + Math.min(0.85, g.tick * diffCfg.speedRamp);
        const stepSpeed = diffCfg.baseSpeed * speedMultiplier;

        g.scrollOffset = (g.scrollOffset + stepSpeed * 8) % 60;
        g.progress = Math.min(100, g.progress + stepSpeed * 0.085);

        // Smooth lane interpolation
        g.visualLane += (g.lane - g.visualLane) * 0.24;

        // Action timer (jump/slide)
        if (g.actionTimer > 0) {
          g.actionTimer -= 1;
          if (g.actionTimer === 0) g.action = 'run';
        }

        // Spawn obstacles & powerups deterministically via seeded RNG
        if (g.tick % diffCfg.spawnTicks === 0) {
          const r = g.rng();
          const isPower = r < 0.38;
          const template = isPower
            ? POWERUPS[Math.floor(g.rng() * POWERUPS.length)]
            : OBSTACLES[Math.floor(g.rng() * OBSTACLES.length)];
          g.entities.push({
            id: g.tick,
            lane: Math.floor(g.rng() * 3),
            z: 0.04,
            isPowerup: isPower,
            resolved: false,
            ...template,
          });
        }

        // Move entities & check collisions
        const nextEntities = [];
        for (const ent of g.entities) {
          ent.z += stepSpeed * 0.022;

          // Magnet pulls powerups toward player lane
          if (isMagnet && ent.isPowerup && ent.z > 0.45 && ent.z < 0.92) {
            ent.lane += (g.lane - ent.lane) * 0.16;
          }

          // Check pass / collision at player depth (z between 0.78 and 0.91)
          if (!ent.resolved && ent.z >= 0.78 && ent.z <= 0.91) {
            const laneDist = Math.abs(ent.lane - g.visualLane);
            if (laneDist < 0.48) {
              ent.resolved = true;
              if (ent.isPowerup) {
                if (ent.type === 'coin') {
                  g.coins += 15;
                  g.score += 15;
                  audioEngine.playCoin();
                } else if (ent.type === 'lixi') {
                  g.boostUntil = now + 3200;
                  g.score += 25;
                  audioEngine.playWin();
                } else if (ent.type === 'shield') {
                  g.shield = true;
                  audioEngine.playCoin();
                } else if (ent.type === 'magnet') {
                  g.magnetUntil = now + 5000;
                  audioEngine.playCoin();
                }
                continue; // Consumed
              } else {
                const dodged =
                  (ent.dodge === 'jump' && g.action === 'jump') ||
                  (ent.dodge === 'slide' && g.action === 'slide');

                if (!dodged && !isInvuln) {
                  if (g.shield) {
                    g.shield = false;
                    g.invulnUntil = now + 1000;
                    audioEngine.playClick();
                  } else {
                    g.lives -= 1;
                    g.combo = 0;
                    g.invulnUntil = now + 1500;
                    g.progress = Math.max(0, g.progress - 3);
                    audioEngine.playLose();
                    if (g.lives <= 0) {
                      finishRace(false);
                    }
                  }
                }
              }
            }
          } else if (!ent.resolved && ent.z > 0.91 && !ent.isPowerup) {
            // Successfully dodged obstacle!
            ent.resolved = true;
            g.combo = Math.min(10, g.combo + 1);
            const mult = Math.min(5, 1 + Math.floor(g.combo / 2));
            g.score += 10 * mult;
            if (g.combo > 0 && g.combo % 3 === 0) {
              audioEngine.playCombo();
            }
          }

          if (ent.z < 1.08) {
            nextEntities.push(ent);
          }
        }
        g.entities = nextEntities;

        if (g.progress >= 100) {
          finishRace(true);
        }

        // Throttle React HUD updates every 6 frames (~10fps) for smooth UI without re-render overhead
        if (g.tick % 6 === 0) {
          setHud({
            progress: Math.round(g.progress),
            coins: g.coins,
            score: g.score,
            lives: g.lives,
            combo: g.combo,
            elapsed: g.elapsed,
            shield: g.shield,
            boost: isBoost,
            magnet: isMagnet,
          });
        }
      }

      // === DRAW BACKGROUND ===
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, '#4a040c');
      skyGrad.addColorStop(0.32, '#8f0e1c');
      skyGrad.addColorStop(1, '#2b0307');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      const horizonY = H * 0.24;

      // Distant festive lanterns & arch
      ctx.fillStyle = '#f5c542';
      ctx.font = 'bold 14px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏮 ĐƯỜNG ĐUA HỘI XUÂN 2027 🏮', W / 2, 28);

      // Perspective Road
      const topLeft = W * 0.5 - W * 0.14;
      const topRight = W * 0.5 + W * 0.14;
      const botLeft = W * 0.5 - W * 0.38;
      const botRight = W * 0.5 + W * 0.38;

      const roadGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      roadGrad.addColorStop(0, '#5c121a');
      roadGrad.addColorStop(1, '#310509');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(topLeft, horizonY);
      ctx.lineTo(topRight, horizonY);
      ctx.lineTo(botRight, H);
      ctx.lineTo(botLeft, H);
      ctx.closePath();
      ctx.fill();

      // Gold road borders
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(topLeft, horizonY);
      ctx.lineTo(botLeft, H);
      ctx.moveTo(topRight, horizonY);
      ctx.lineTo(botRight, H);
      ctx.stroke();

      // Scrolling lane dividers & roadside blossoms
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const rawZ = ((i * 60 + g.scrollOffset) % 600) / 600;
        const z = rawZ * rawZ; // Perspective acceleration
        const y = horizonY + (H - horizonY) * z;
        const x1 = getLaneX(0.5, z, W);
        const x2 = getLaneX(1.5, z, W);

        ctx.beginPath();
        ctx.arc(x1, y, 2 + z * 2.5, 0, Math.PI * 2);
        ctx.arc(x2, y, 2 + z * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.5)';
        ctx.fill();

        // Roadside Mai / Đào flowers
        if (i % 2 === 0) {
          const leftFlowerX = W * 0.5 - (W * 0.19 + W * 0.28 * z);
          const rightFlowerX = W * 0.5 + (W * 0.19 + W * 0.28 * z);
          ctx.font = `${Math.round(12 + z * 18)}px sans-serif`;
          ctx.fillText('🌼', leftFlowerX, y);
          ctx.fillText('🌸', rightFlowerX, y);
        }
      }

      // Draw entities sorted back-to-front
      const sortedEntities = [...g.entities].sort((a, b) => a.z - b.z);
      for (const ent of sortedEntities) {
        const y = horizonY + (H - horizonY) * ent.z;
        const x = getLaneX(ent.lane, ent.z, W);
        const size = Math.round(16 + ent.z * 32);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(x, y + size * 0.35, size * 0.42, size * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();

        if (ent.isPowerup) {
          ctx.shadowColor = '#f5c542';
          ctx.shadowBlur = 12;
        }
        ctx.font = `${size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ent.emoji, x, y);
        ctx.shadowBlur = 0;
      }

      // Draw Multiplayer Opponents on the same track
      for (const opp of opponentsRef.current) {
        const relDiff = (opp.progress || 0) - g.progress;
        const oppZ = Math.min(0.95, Math.max(0.12, 0.84 - relDiff * 0.035));
        const oppX = getLaneX(opp.lane ?? 1, oppZ, W);
        const oppY = horizonY + (H - horizonY) * oppZ;
        const oppSize = Math.round(18 + oppZ * 26);

        ctx.globalAlpha = opp.online === false ? 0.45 : 0.88;
        ctx.font = `${oppSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(opp.avatar || '🏮', oppX, oppY - (opp.action === 'jump' ? 18 : 0));

        ctx.font = 'bold 11px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(opp.name || 'Đối thủ', oppX, oppY - oppSize * 0.72);
        ctx.globalAlpha = 1;
      }

      // Draw Local Player Character
      const playerZ = 0.85;
      const playerX = getLaneX(g.visualLane, playerZ, W);
      const basePlayerY = horizonY + (H - horizonY) * playerZ;
      const runBob = g.action === 'run' && phase === 'racing' ? Math.sin(g.tick * 0.35) * 4 : 0;
      const jumpLift = g.action === 'jump' ? Math.sin((g.actionTimer / 38) * Math.PI) * 54 : 0;
      const slideSquash = g.action === 'slide' ? 0.72 : 1;
      const playerY = basePlayerY - jumpLift + runBob;

      const isInvulnBlink = now < g.invulnUntil && Math.floor(now / 100) % 2 === 0;
      if (!isInvulnBlink) {
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        const shadowScale = Math.max(0.45, 1 - jumpLift / 80);
        ctx.beginPath();
        ctx.ellipse(playerX, basePlayerY + 18, 22 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Boost trail
        if (now < g.boostUntil) {
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(playerX - 10, playerY + 12);
          ctx.lineTo(playerX - 16, playerY + 34);
          ctx.moveTo(playerX + 10, playerY + 12);
          ctx.lineTo(playerX + 16, playerY + 34);
          ctx.stroke();
        }

        // Shield aura
        if (g.shield) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(playerX, playerY, 28, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(playerX, playerY);
        ctx.scale(g.action === 'slide' ? 1.2 : 1, slideSquash);
        ctx.font = '42px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(currentPlayer?.avatar || '🐐', 0, 0);
        ctx.restore();
      }

      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animId);
  }, [phase, difficulty, currentPlayer?.avatar, finishRace]);

  // Sync progress to Firebase RTDB every 220ms
  useEffect(() => {
    if (!isMultiplayer || phase !== 'racing' || !rtdb || !currentPlayer || !roomData?.code) return;
    const syncTimer = setInterval(() => {
      const g = gameRef.current;
      update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
        progress: Math.round(g.progress),
        lane: g.lane,
        action: g.action,
        score: Math.min(500, g.score + g.coins),
      });
    }, 220);
    return () => clearInterval(syncTimer);
  }, [isMultiplayer, phase, currentPlayer, roomData?.code]);

  const handleRestartSingle = (newDiff = difficulty) => {
    audioEngine.playClick();
    const id = `single_race_${Date.now()}`;
    matchIdRef.current = id;
    setDifficulty(newDiff);
    gameRef.current = {
      lane: 1,
      visualLane: 1,
      action: 'run',
      actionTimer: 0,
      progress: 0,
      coins: 0,
      score: 0,
      combo: 0,
      lives: 3,
      invulnUntil: 0,
      shield: false,
      boostUntil: 0,
      magnetUntil: 0,
      elapsed: 0,
      scrollOffset: 0,
      tick: 0,
      ended: false,
      entities: [],
      rng: createSeededRng(id),
    };
    setHud({
      progress: 0,
      coins: 0,
      score: 0,
      lives: 3,
      combo: 0,
      elapsed: 0,
      shield: false,
      boost: false,
      magnet: false,
    });
    setCountdown(3);
    setPhase('countdown');
  };

  // Touch swipe on canvas
  const handleTouchStart = (e) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e) => {
    if (!touchStartRef.current || phase !== 'racing') return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 24) {
      triggerAction(dx > 0 ? 'right' : 'left');
    } else if (Math.abs(dy) > 24) {
      triggerAction(dy < 0 ? 'jump' : 'slide');
    }
    touchStartRef.current = null;
  };

  const raceStandings = isMultiplayer
    ? Object.values(roomData.players || {}).sort((a, b) => {
        if (a.finished && b.finished) return (a.finishTime || 0) - (b.finishTime || 0);
        if (a.finished) return -1;
        if (b.finished) return 1;
        return (b.progress || 0) - (a.progress || 0);
      })
    : [];

  return (
    <div className="container page-transition" style={{ padding: '20px 20px 60px' }}>
      <GameHeader
        title="Đại Chiến Đường Đua Ngày Tết"
        icon="🏎️"
        instructions="Dùng phím mũi tên / WASD hoặc vuốt màn hình để Chuyển làn, Nhảy qua Bánh chưng/Chậu hoa/Hộp quà/Pháo Tết, Trượt qua Cây quất. Né liên tiếp để tích Combo nhân điểm! Cẩn thận bạn chỉ có 3 mạng tim!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {!isMultiplayer && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          {Object.entries(DIFFICULTIES).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => handleRestartSingle(key)}
              className={`btn-tet ${difficulty === key ? 'btn-gold' : 'btn-outline-gold'}`}
              style={{ padding: '7px 16px', fontSize: '0.84rem' }}
            >
              Mức độ: {cfg.label}
            </button>
          ))}
        </div>
      )}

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
                <span style={{ width: '56px', textAlign: 'right', fontSize: '0.8rem', fontWeight: 700 }}>
                  {p.finished ? '🏁 Đích' : p.eliminated ? '💥 Hết tim' : `${p.progress || 0}%`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tet-card" style={{ padding: '18px', maxWidth: '720px', margin: '0 auto' }}>
        {/* HUD */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', fontSize: '0.9rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', gap: '3px', color: '#ef4444' }}>
              {[0, 1, 2].map((i) => (
                <Heart key={i} size={17} fill={i < hud.lives ? '#ef4444' : 'transparent'} />
              ))}
            </span>
            <span style={{ fontWeight: 700, color: '#ffe270' }}>🏁 {hud.progress}%</span>
            <span style={{ fontWeight: 700, color: '#fb923c' }}>🪙 {hud.coins}</span>
            <span style={{ fontWeight: 700, color: '#86efac' }}>⭐ {hud.score}đ</span>
            {hud.combo >= 2 && (
              <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'rgba(249,115,22,0.28)', color: '#fdba74', fontWeight: 800, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Flame size={13} /> Combo x{hud.combo}
              </span>
            )}
            <span style={{ fontWeight: 600, color: '#fde68a', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <Clock size={14} /> {hud.elapsed}s
            </span>
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            {hud.shield && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(56,189,248,0.25)', fontSize: '0.76rem' }}><Shield size={12} /> Khiên</span>}
            {hud.boost && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(245,197,66,0.3)', fontSize: '0.76rem' }}><Zap size={12} /> Tăng tốc</span>}
            {hud.magnet && <span style={{ padding: '3px 8px', borderRadius: '999px', background: 'rgba(239,68,68,0.3)', fontSize: '0.76rem' }}><Magnet size={12} /> Nam châm</span>}
          </div>
        </div>

        {/* Canvas Arena */}
        <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', border: '2px solid rgba(245, 197, 66, 0.55)' }}>
          <canvas
            ref={canvasRef}
            width={660}
            height={400}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none' }}
          />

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

          {(phase === 'finished' || phase === 'lost') && (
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
              <Trophy size={44} color={phase === 'finished' ? '#f5c542' : '#fca5a5'} style={{ marginBottom: '8px' }} />
              <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.75rem', marginBottom: '6px' }}>
                {phase === 'finished' ? 'Về Đích Rực Rỡ!' : 'Hết Mạng Tim Rồi!'}
              </h2>
              <p style={{ color: '#fde68a', marginBottom: '12px', fontSize: '0.92rem' }}>
                Quãng đường: <strong>{hud.progress}%</strong> • Thời gian: <strong>{hud.elapsed}s</strong> • Điểm: <strong>{hud.score}</strong>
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
                  <button onClick={() => handleRestartSingle(difficulty)} className="btn-tet btn-gold">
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

        {/* Touch & On-Screen Controls */}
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
