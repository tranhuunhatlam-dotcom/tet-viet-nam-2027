import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  RotateCcw,
  RotateCw,
  Trophy,
  CheckCircle2,
  AlertCircle,
  Flame,
  Sparkles,
} from 'lucide-react';
import { ref, update } from 'firebase/database';
import GameHeader from '../components/GameHeader';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { rtdb } from '../firebase/config';
import { audioEngine } from '../utils/audio';
import { triggerWinConfetti } from '../utils/effects';

const RECIPES = {
  easy: {
    label: 'Dễ • Bánh Chưng Truyền Thống (120s)',
    time: 120,
    riceColor: '#f8fafc',
    steps: [
      { id: 'leaf', type: 'drag', short: 'Lá dong', emoji: '🌿', hint: 'Kéo thả hoặc chạm Lá dong vào khuôn gỗ' },
      { id: 'align', type: 'align', short: 'Căn chỉnh lá', emoji: '🧭', hint: 'Xoay lá dong về đúng góc 0° rồi xác nhận' },
      { id: 'rice1', type: 'drag', short: 'Gạo nếp lớp 1', emoji: '🍚', hint: 'Rải lớp gạo nếp trắng vào đáy khuôn' },
      { id: 'bean', type: 'drag', short: 'Đậu xanh', emoji: '🟡', hint: 'Cho nhân đậu xanh đồ chín vào giữa' },
      { id: 'meat', type: 'drag', short: 'Thịt ba chỉ', emoji: '🥩', hint: 'Đặt miếng thịt ba chỉ ướp tiêu lên trên' },
      { id: 'rice2', type: 'drag', short: 'Gạo nếp phủ', emoji: '🥣', hint: 'Phủ kín nhân bằng lớp gạo nếp thứ hai' },
      { id: 'fold', type: 'fold', short: 'Gấp 4 mép lá', emoji: '📦', hint: 'Bấm gấp lần lượt 4 mép lá: Trên → Dưới → Trái → Phải' },
      { id: 'tie', type: 'tie', short: 'Buộc 4 dây lạt', emoji: '🎀', hint: 'Buộc lần lượt 4 đường lạt cố định bánh' },
    ],
  },
  normal: {
    label: 'Trung bình • Bánh Chưng Gấc Đỏ (95s)',
    time: 95,
    riceColor: '#f87171',
    steps: [
      { id: 'leaf', type: 'drag', short: 'Lá dong', emoji: '🌿', hint: 'Kéo thả Lá dong vào khuôn gỗ' },
      { id: 'align', type: 'align', short: 'Căn chỉnh lá', emoji: '🧭', hint: 'Xoay lá dong về đúng góc 0° rồi xác nhận' },
      { id: 'rice1', type: 'drag', short: 'Gạo nếp gấc 1', emoji: '🍓', hint: 'Rải lớp gạo nếp trộn gấc đỏ au' },
      { id: 'bean', type: 'drag', short: 'Đậu xanh', emoji: '🟡', hint: 'Thêm lớp đậu xanh bùi béo' },
      { id: 'meat', type: 'drag', short: 'Thịt ba chỉ', emoji: '🥩', hint: 'Đặt nhân thịt ba chỉ vào giữa' },
      { id: 'rice2', type: 'drag', short: 'Gạo nếp gấc 2', emoji: '🥣', hint: 'Phủ kín nhân bằng lớp gạo nếp gấc' },
      { id: 'fold', type: 'fold', short: 'Gấp 4 mép lá', emoji: '📦', hint: 'Gấp lần lượt 4 mép lá thành khối vuông' },
      { id: 'tie', type: 'tie', short: 'Buộc 4 dây lạt', emoji: '🎀', hint: 'Buộc chắc 4 đường lạt giang' },
    ],
  },
  hard: {
    label: 'Khó • Bánh Chưng Ngũ Sắc (75s)',
    time: 75,
    riceColor: '#86efac',
    steps: [
      { id: 'leaf', type: 'drag', short: 'Lá dong', emoji: '🌿', hint: 'Đặt lá dong vào khuôn' },
      { id: 'align', type: 'align', short: 'Căn chỉnh lá', emoji: '🧭', hint: 'Xoay lá dong về đúng góc 0°' },
      { id: 'rice1', type: 'drag', short: 'Gạo lá dứa', emoji: '🍚', hint: 'Rải lớp gạo nếp lá dứa xanh mát' },
      { id: 'bean', type: 'drag', short: 'Đậu xanh', emoji: '🟡', hint: 'Thêm nhân đậu xanh' },
      { id: 'meat', type: 'drag', short: 'Thịt ba chỉ', emoji: '🥩', hint: 'Đặt thịt ba chỉ ướp gia vị' },
      { id: 'egg', type: 'drag', short: 'Trứng muối', emoji: '🥚', hint: 'Thêm lòng đỏ trứng muối đặc biệt' },
      { id: 'rice2', type: 'drag', short: 'Gạo nếp phủ', emoji: '🥣', hint: 'Phủ kín lớp gạo nếp trên cùng' },
      { id: 'fold', type: 'fold', short: 'Gấp 4 mép lá', emoji: '📦', hint: 'Gấp đủ 4 mép lá theo thứ tự' },
      { id: 'tie', type: 'tie', short: 'Buộc 4 dây lạt', emoji: '🎀', hint: 'Buộc 4 đường lạt hoàn chỉnh' },
    ],
  },
};

const FOLD_DIRECTIONS = ['Trên', 'Dưới', 'Trái', 'Phải'];

export default function BanhChungGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const myRoomPlayer = isMultiplayer && currentPlayer ? roomData.players?.[currentPlayer.uid] : null;
  const initialLevel = roomData?.level || 'normal';

  const [level, setLevel] = useState(initialLevel);
  const recipe = RECIPES[level] || RECIPES.normal;
  const steps = recipe.steps;

  const [currentStep, setCurrentStep] = useState(myRoomPlayer?.currentStep || 0);
  const [score, setScore] = useState(myRoomPlayer?.score || 0);
  const [combo, setCombo] = useState(0);
  const [mistakes, setMistakes] = useState(myRoomPlayer?.mistakes || 0);
  const [timeLeft, setTimeLeft] = useState(recipe.time);
  const [status, setStatus] = useState(myRoomPlayer?.finished ? 'won' : 'playing');

  // Sub-interaction states
  const [leafAngle, setLeafAngle] = useState(45);
  const [foldCount, setFoldCount] = useState(0);
  const [tieCount, setTieCount] = useState(0);

  const [shuffledIngredients, setShuffledIngredients] = useState(() =>
    recipe.steps.filter((s) => s.type === 'drag').sort(() => Math.random() - 0.5)
  );
  const [draggedId, setDraggedId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const matchIdRef = useRef(roomData?.matchId || '');
  useEffect(() => {
    if (!matchIdRef.current) {
      matchIdRef.current = `single_bc_${Date.now()}`;
    }
  }, []);

  // Synchronized Timer
  useEffect(() => {
    if (status !== 'playing') return;
    const t = setTimeout(() => {
      if (isMultiplayer && roomData?.startedAt) {
        const elapsed = Math.floor((Date.now() - roomData.startedAt) / 1000);
        const rem = Math.max(0, recipe.time - elapsed);
        setTimeLeft(rem);
        if (rem <= 0) {
          setStatus('lost');
          audioEngine.playLose();
          onNotify?.('⏰ Hết giờ rồi! Chiếc bánh chưng chưa kịp hoàn thành.', 'error');
        }
      } else if (timeLeft <= 1) {
        setTimeLeft(0);
        setStatus('lost');
        audioEngine.playLose();
        onNotify?.('⏰ Hết giờ rồi! Chiếc bánh chưng chưa kịp hoàn thành.', 'error');
      } else {
        setTimeLeft((v) => v - 1);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [status, timeLeft, isMultiplayer, roomData?.startedAt, recipe.time, onNotify]);

  const syncProgress = (nextStep, nextScore, nextMistakes, finished = false) => {
    if (!isMultiplayer || !rtdb || !currentPlayer || !roomData?.code) return;
    const progressPct = Math.round((nextStep / steps.length) * 100);
    update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
      currentStep: nextStep,
      mistakes: nextMistakes,
      progress: progressPct,
      score: Math.min(500, nextScore),
      ...(finished ? { finished: true, finishTime: Date.now() } : {}),
    });
  };

  const advanceStepSuccess = (msg) => {
    const nextCombo = combo + 1;
    const bonusPts = 25 + Math.min(25, nextCombo * 5);
    const nextScore = score + bonusPts;
    const nextStep = currentStep + 1;

    setCombo(nextCombo);
    setScore(nextScore);
    setCurrentStep(nextStep);
    setFeedback(`✅ ${msg} (+${bonusPts}đ${nextCombo >= 2 ? ` • Combo x${nextCombo}` : ''})`);

    if (nextCombo >= 3) {
      audioEngine.playCombo();
    } else {
      audioEngine.playCoin();
    }

    if (nextStep >= steps.length) {
      setStatus('won');
      audioEngine.playWin();
      triggerWinConfetti();

      const timeBonus = timeLeft * 2;
      const accuracyBonus = Math.max(0, 60 - mistakes * 12);
      const finalScore = Math.min(500, nextScore + timeBonus + accuracyBonus);
      const coinsEarned = Math.min(300, 75 + Math.floor(timeBonus / 2) + (mistakes === 0 ? 45 : 0));

      setScore(finalScore);
      syncProgress(steps.length, finalScore, mistakes, true);

      recordMatchResult({
        matchId: matchIdRef.current,
        gameType: 'banhchung',
        coinsEarned,
        scoreEarned: finalScore,
        xpEarned: 45,
        isWin: true,
        summary: `Hoàn thành ${recipe.label.split('•')[1]?.trim() || 'Bánh Chưng'} (+${coinsEarned} xu)`,
      });

      onNotify?.(`🟩 Tuyệt vời! Hoàn thành bánh chưng (+${coinsEarned} xu, +${finalScore} điểm)!`, 'win');
    } else {
      syncProgress(nextStep, nextScore, mistakes, false);
    }
  };

  const registerMistake = (msg) => {
    audioEngine.playLose();
    const nextMistakes = mistakes + 1;
    const nextScore = Math.max(0, score - 15);
    setMistakes(nextMistakes);
    setCombo(0);
    setScore(nextScore);
    setFeedback(`❌ ${msg} (-15 điểm)`);
    syncProgress(currentStep, nextScore, nextMistakes, false);
  };

  const activeStepObj = steps[currentStep];

  const handleIngredientAction = (stepId) => {
    if (status !== 'playing' || !activeStepObj) return;
    if (activeStepObj.type !== 'drag') {
      registerMistake(`Hiện đang ở bước "${activeStepObj.short}", không phải thêm nguyên liệu!`);
      return;
    }
    if (stepId === activeStepObj.id) {
      advanceStepSuccess(`Đã thêm ${activeStepObj.short}`);
    } else {
      registerMistake(`Sai thứ tự! Cần "${activeStepObj.short}"`);
    }
  };

  const handleConfirmAlign = () => {
    if (status !== 'playing' || activeStepObj?.type !== 'align') return;
    if (leafAngle === 0) {
      advanceStepSuccess('Căn chỉnh lá dong chuẩn xác 0°!');
    } else {
      registerMistake(`Lá đang lệch ${leafAngle}°, hãy xoay về 0° trước!`);
    }
  };

  const handleFoldDirection = (idx) => {
    if (status !== 'playing' || activeStepObj?.type !== 'fold') return;
    if (idx === foldCount) {
      audioEngine.playClick();
      const next = foldCount + 1;
      setFoldCount(next);
      if (next >= 4) {
        advanceStepSuccess('Đã gấp vuông vắn 4 mép lá!');
      } else {
        setFeedback(`📦 Đã gấp mép ${FOLD_DIRECTIONS[idx]} (${next}/4)`);
      }
    } else {
      registerMistake(`Gấp sai thứ tự! Hãy bấm mép "${FOLD_DIRECTIONS[foldCount]}"`);
    }
  };

  const handleTieClick = (idx) => {
    if (status !== 'playing' || activeStepObj?.type !== 'tie') return;
    if (idx === tieCount) {
      audioEngine.playClick();
      const next = tieCount + 1;
      setTieCount(next);
      if (next >= 4) {
        advanceStepSuccess('Buộc 4 đường lạt hoàn hảo!');
      } else {
        setFeedback(`🎀 Đã buộc dây lạt thứ ${next}/4`);
      }
    } else {
      registerMistake(`Hãy buộc dây lạt số ${tieCount + 1} theo thứ tự!`);
    }
  };

  const handleRestart = (newLevel = level) => {
    audioEngine.playClick();
    const cfg = RECIPES[newLevel] || RECIPES.normal;
    matchIdRef.current = `single_bc_${Date.now()}`;
    setLevel(newLevel);
    setCurrentStep(0);
    setScore(0);
    setCombo(0);
    setMistakes(0);
    setTimeLeft(cfg.time);
    setStatus('playing');
    setLeafAngle([-45, -30, 30, 45][Math.floor(Math.random() * 4)]);
    setFoldCount(0);
    setTieCount(0);
    setFeedback('');
    setShuffledIngredients(cfg.steps.filter((s) => s.type === 'drag').sort(() => Math.random() - 0.5));
  };

  const accuracy =
    currentStep + mistakes > 0
      ? Math.round((currentStep / (currentStep + mistakes)) * 100)
      : 100;

  const opponents = isMultiplayer
    ? Object.values(roomData.players || {}).sort((a, b) => {
        if (a.finished && b.finished) return (a.finishTime || 0) - (b.finishTime || 0);
        if (a.finished) return -1;
        if (b.finished) return 1;
        return (b.score || 0) - (a.score || 0);
      })
    : [];

  const hasLeaf = currentStep > steps.findIndex((s) => s.id === 'leaf');
  const hasRice1 = currentStep > steps.findIndex((s) => s.id === 'rice1');
  const hasBean = currentStep > steps.findIndex((s) => s.id === 'bean');
  const hasMeat = currentStep > steps.findIndex((s) => s.id === 'meat');
  const hasEgg = steps.some((s) => s.id === 'egg') && currentStep > steps.findIndex((s) => s.id === 'egg');
  const hasRice2 = currentStep > steps.findIndex((s) => s.id === 'rice2');
  const isFolded = currentStep > steps.findIndex((s) => s.id === 'fold');

  return (
    <div className="container page-transition" style={{ padding: '20px 20px 60px' }}>
      <GameHeader
        title="Đại Chiến Gói Bánh Chưng"
        icon="🟩"
        instructions="Thực hiện lần lượt các bước trên bàn gói bánh: (1) Kéo thả hoặc chạm nguyên liệu vào khuôn theo đúng công thức, (2) Xoay căn lá dong về 0°, (3) Gấp 4 mép lá theo thứ tự Trên → Dưới → Trái → Phải, (4) Buộc 4 dây lạt. Làm đúng liên tiếp để nhận Combo, làm sai bị trừ 15 điểm!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {!isMultiplayer && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          {Object.entries(RECIPES).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => handleRestart(key)}
              className={`btn-tet ${level === key ? 'btn-gold' : 'btn-outline-gold'}`}
              style={{ padding: '7px 14px', fontSize: '0.82rem' }}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      )}

      {isMultiplayer && (
        <div className="tet-card" style={{ padding: '14px 18px', marginBottom: '16px' }}>
          <div style={{ fontSize: '0.85rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
            👨‍🍳 Tiến độ & Điểm các đầu bếp (Phòng {roomData.code})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {opponents.map((p, idx) => (
              <div key={p.uid} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ width: '24px', fontWeight: 800, color: '#f5c542' }}>#{idx + 1}</span>
                <span>{p.avatar}</span>
                <span style={{ width: '115px', fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name}
                </span>
                <div style={{ flex: 1, height: '9px', background: 'rgba(255,255,255,0.12)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${p.progress || 0}%`, height: '100%', background: '#84cc16', transition: 'width 0.25s' }} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, width: '74px', textAlign: 'right', color: '#ffe270' }}>
                  {p.score || 0}đ {p.finished ? '🏆' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: Interactive Wooden Mold Workbench */}
        <div className="tet-card" style={{ padding: '20px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '0.88rem', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ color: timeLeft <= 15 ? '#fca5a5' : '#ffe270', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={15} /> {timeLeft}s
            </span>
            <span style={{ color: '#86efac', fontWeight: 700 }}>⭐ {score}đ</span>
            {combo >= 2 && (
              <span style={{ color: '#fdba74', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Flame size={14} /> Combo x{combo}
              </span>
            )}
            <span style={{ color: '#fde68a' }}>Chính xác: <strong>{accuracy}%</strong></span>
          </div>

          {/* Interactive SVG Mold & Layers */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (draggedId) {
                handleIngredientAction(draggedId);
                setDraggedId(null);
              }
            }}
            style={{
              borderRadius: '18px',
              border: '2px dashed rgba(245, 197, 66, 0.6)',
              background: 'radial-gradient(circle, rgba(245, 197, 66, 0.14), rgba(42, 4, 8, 0.9))',
              padding: '16px',
              marginBottom: '14px',
            }}
          >
            <svg viewBox="0 0 260 220" style={{ width: '100%', maxWidth: '280px', height: 'auto', margin: '0 auto', display: 'block' }}>
              {/* Wooden Mold */}
              <rect x="40" y="20" width="180" height="180" rx="14" fill="#78350f" stroke="#d97706" strokeWidth="4" />
              <rect x="54" y="34" width="152" height="152" rx="8" fill="#451a03" />

              {/* Leaf layer with rotation */}
              {hasLeaf && (
                <g transform={`rotate(${currentStep > 1 ? 0 : leafAngle} 130 110)`}>
                  <rect x="62" y="42" width="136" height="136" rx="10" fill="#15803d" stroke="#86efac" strokeWidth="2.5" />
                  <line x1="62" y1="110" x2="198" y2="110" stroke="#4ade80" strokeWidth="1.5" opacity="0.5" />
                  <line x1="130" y1="42" x2="130" y2="178" stroke="#4ade80" strokeWidth="1.5" opacity="0.5" />
                </g>
              )}

              {/* Rice 1 */}
              {hasRice1 && !isFolded && (
                <rect x="74" y="54" width="112" height="112" rx="10" fill={recipe.riceColor} opacity="0.92" />
              )}

              {/* Mung Bean */}
              {hasBean && !isFolded && (
                <rect x="86" y="66" width="88" height="88" rx="12" fill="#facc15" />
              )}

              {/* Pork */}
              {hasMeat && !isFolded && (
                <rect x="98" y="84" width="64" height="52" rx="8" fill="#ef4444" stroke="#fecaca" strokeWidth="2" />
              )}

              {/* Salted Egg (Hard mode) */}
              {hasEgg && !isFolded && (
                <>
                  <circle cx="115" cy="110" r="10" fill="#f97316" />
                  <circle cx="145" cy="110" r="10" fill="#f97316" />
                </>
              )}

              {/* Rice 2 cover */}
              {hasRice2 && !isFolded && (
                <rect x="76" y="56" width="108" height="108" rx="10" fill={recipe.riceColor} opacity="0.88" />
              )}

              {/* Folded Green Square */}
              {isFolded && (
                <rect x="64" y="44" width="132" height="132" rx="12" fill="#22c55e" stroke="#dcfce7" strokeWidth="3" />
              )}

              {/* 4 Bamboo Ties */}
              {tieCount >= 1 && <line x1="104" y1="40" x2="104" y2="180" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />}
              {tieCount >= 2 && <line x1="156" y1="40" x2="156" y2="180" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />}
              {tieCount >= 3 && <line x1="60" y1="84" x2="200" y2="84" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />}
              {tieCount >= 4 && <line x1="60" y1="136" x2="200" y2="136" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />}
            </svg>

            <div style={{ fontWeight: 700, color: '#ffe270', marginTop: '8px', fontSize: '1.02rem' }}>
              {status === 'won'
                ? '🎉 Bánh Chưng Hoàn Hảo!'
                : status === 'lost'
                  ? '⏰ Hết giờ!'
                  : `Bước ${currentStep + 1}/${steps.length}: ${activeStepObj?.short}`}
            </div>
            {status === 'playing' && (
              <p style={{ fontSize: '0.84rem', color: '#fde68a', marginTop: '4px' }}>
                💡 {activeStepObj?.hint}
              </p>
            )}
          </div>

          {/* Skill Mini-Controls based on current step type */}
          {status === 'playing' && activeStepObj?.type === 'align' && (
            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(245,197,66,0.12)', marginBottom: '12px' }}>
              <div style={{ fontSize: '0.86rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
                Góc lá hiện tại: {leafAngle}° (Cần 0°)
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button onClick={() => { audioEngine.playClick(); setLeafAngle((a) => a - 15); }} className="btn-tet btn-outline-gold" style={{ padding: '8px 12px' }}>
                  <RotateCcw size={16} /> -15°
                </button>
                <button onClick={handleConfirmAlign} className="btn-tet btn-gold" style={{ padding: '8px 18px' }}>
                  <Sparkles size={16} /> Xác Nhận 0°
                </button>
                <button onClick={() => { audioEngine.playClick(); setLeafAngle((a) => a + 15); }} className="btn-tet btn-outline-gold" style={{ padding: '8px 12px' }}>
                  +15° <RotateCw size={16} />
                </button>
              </div>
            </div>
          )}

          {status === 'playing' && activeStepObj?.type === 'fold' && (
            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(245,197,66,0.12)', marginBottom: '12px' }}>
              <div style={{ fontSize: '0.84rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
                Gấp theo thứ tự ({foldCount}/4): Trên → Dưới → Trái → Phải
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {FOLD_DIRECTIONS.map((dir, idx) => (
                  <button
                    key={dir}
                    onClick={() => handleFoldDirection(idx)}
                    disabled={idx < foldCount}
                    className={`btn-tet ${idx < foldCount ? 'btn-gold' : 'btn-outline-gold'}`}
                    style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                  >
                    {idx < foldCount ? `✓ ${dir}` : `Gấp ${dir}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {status === 'playing' && activeStepObj?.type === 'tie' && (
            <div style={{ padding: '12px', borderRadius: '12px', background: 'rgba(245,197,66,0.12)', marginBottom: '12px' }}>
              <div style={{ fontSize: '0.84rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
                Buộc lần lượt 4 dây lạt ({tieCount}/4)
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {[0, 1, 2, 3].map((idx) => (
                  <button
                    key={idx}
                    onClick={() => handleTieClick(idx)}
                    disabled={idx < tieCount}
                    className={`btn-tet ${idx < tieCount ? 'btn-gold' : 'btn-red'}`}
                    style={{ padding: '8px 14px', fontSize: '0.84rem' }}
                  >
                    {idx < tieCount ? `✓ Lạt ${idx + 1}` : `Buộc Lạt ${idx + 1}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {feedback && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                background: feedback.startsWith('✅') || feedback.startsWith('📦') || feedback.startsWith('🎀')
                  ? 'rgba(34, 197, 94, 0.18)'
                  : 'rgba(239, 68, 68, 0.18)',
                color: feedback.startsWith('❌') ? '#fca5a5' : '#86efac',
                fontSize: '0.86rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                marginBottom: '12px',
              }}
            >
              {feedback.startsWith('❌') ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
              {feedback}
            </div>
          )}

          {status !== 'playing' && (
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {!isMultiplayer ? (
                <button onClick={() => handleRestart(level)} className="btn-tet btn-gold">
                  <RotateCcw size={17} /> Gói Lại Bánh Mới
                </button>
              ) : (
                <>
                  {roomData.hostId === currentPlayer?.uid && (
                    <button onClick={resetRoomToLobby} className="btn-tet btn-gold">
                      <Trophy size={17} /> Về Phòng Chờ
                    </button>
                  )}
                  <button onClick={leaveRoom} className="btn-tet btn-outline-gold">
                    Rời Phòng
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Ingredient Tray */}
        <div className="tet-card" style={{ padding: '22px' }}>
          <h2 style={{ fontSize: '1.12rem', color: '#ffe270', marginBottom: '12px' }}>
            🧺 Khay Nguyên Liệu (Kéo thả vào khuôn hoặc Bấm chọn)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
            {shuffledIngredients.map((step) => {
              const stepIdx = steps.findIndex((s) => s.id === step.id);
              const isDone = stepIdx < currentStep;
              return (
                <button
                  key={step.id}
                  draggable={!isDone && status === 'playing'}
                  onDragStart={() => setDraggedId(step.id)}
                  onClick={() => handleIngredientAction(step.id)}
                  disabled={isDone || status !== 'playing'}
                  style={{
                    padding: '14px 10px',
                    borderRadius: '14px',
                    border: isDone ? '1px solid rgba(134, 239, 172, 0.4)' : '1.5px solid rgba(245, 197, 66, 0.45)',
                    background: isDone ? 'rgba(34, 197, 94, 0.14)' : 'rgba(42, 4, 8, 0.72)',
                    color: isDone ? '#86efac' : '#fff8eb',
                    cursor: isDone ? 'default' : 'grab',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '6px',
                    opacity: isDone ? 0.55 : 1,
                  }}
                >
                  <span style={{ fontSize: '2rem' }}>{step.emoji}</span>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, textAlign: 'center' }}>{step.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
