import React, { useState, useEffect, useRef } from 'react';
import { Clock, RotateCcw, Trophy, CheckCircle2, AlertCircle } from 'lucide-react';
import { ref, update } from 'firebase/database';
import GameHeader from '../components/GameHeader';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { rtdb } from '../firebase/config';
import { audioEngine } from '../utils/audio';
import { triggerWinConfetti } from '../utils/effects';

const STEPS = [
  { id: 'pick_leaf', label: '1. Chọn lá dong tươi', short: 'Lá dong', emoji: '🌿', hint: 'Chọn những tàu lá dong xanh mướt, không rách' },
  { id: 'spread_leaf', label: '2. Trải lá vào khuôn', short: 'Trải lá', emoji: '🟩', hint: 'Xếp lá vuông góc vào khuôn gói bánh' },
  { id: 'rice_1', label: '3. Cho lớp gạo nếp đầu', short: 'Gạo nếp 1', emoji: '🍚', hint: 'Rải đều một lớp gạo nếp thơm dẻo' },
  { id: 'filling', label: '4. Thêm đậu xanh & thịt heo', short: 'Nhân đậu thịt', emoji: '🥩', hint: 'Đặt nhân đậu xanh và thịt ba chỉ vào giữa' },
  { id: 'rice_2', label: '5. Phủ thêm lớp gạo nếp', short: 'Gạo nếp 2', emoji: '🥣', hint: 'Phủ kín nhân bánh bằng lớp gạo nếp thứ hai' },
  { id: 'fold', label: '6. Gấp lá thành hình vuông', short: 'Gấp lá', emoji: '📦', hint: 'Gấp gọn các mép lá tạo khối vuông vắn' },
  { id: 'tie', label: '7. Buộc dây lạt hoàn chỉnh', short: 'Buộc lạt', emoji: '🎀', hint: 'Buộc 4 đường lạt giang thật chắc tay' },
];

const LEVEL_TIME = { easy: 120, normal: 90, hard: 60 };

export default function BanhChungGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const myRoomPlayer = isMultiplayer && currentPlayer ? roomData.players?.[currentPlayer.uid] : null;
  const activeLevel = roomData?.level || 'normal';
  const totalLevelTime = LEVEL_TIME[activeLevel] || 90;

  const [level, setLevel] = useState(activeLevel);
  const [currentStep, setCurrentStep] = useState(myRoomPlayer?.currentStep || 0);
  const [mistakes, setMistakes] = useState(myRoomPlayer?.mistakes || 0);
  const [timeLeft, setTimeLeft] = useState(totalLevelTime);
  const [status, setStatus] = useState(myRoomPlayer?.finished ? 'won' : 'playing');
  const [shuffledOptions, setShuffledOptions] = useState(() =>
    [...STEPS].sort(() => Math.random() - 0.5)
  );
  const [draggedId, setDraggedId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const matchIdRef = useRef(roomData?.matchId || '');

  useEffect(() => {
    if (!matchIdRef.current) {
      matchIdRef.current = `single_bc_${Date.now()}`;
    }
  }, []);

  // Synchronized Timer (uses roomData.startedAt in Multiplayer so F5 keeps exact remaining time)
  useEffect(() => {
    if (status !== 'playing') return;
    const t = setTimeout(() => {
      if (isMultiplayer && roomData?.startedAt) {
        const elapsed = Math.floor((Date.now() - roomData.startedAt) / 1000);
        const rem = Math.max(0, totalLevelTime - elapsed);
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
  }, [status, timeLeft, isMultiplayer, roomData?.startedAt, totalLevelTime, onNotify]);

  const handleAttemptStep = (stepId) => {
    if (status !== 'playing') return;
    const expected = STEPS[currentStep];

    if (stepId === expected.id) {
      audioEngine.playClick();
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      setFeedback(`✅ Chính xác! Đã xong bước: ${expected.short}`);

      const progressPct = Math.round((nextStep / STEPS.length) * 100);
      if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
        update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
          currentStep: nextStep,
          mistakes,
          progress: progressPct,
          score: nextStep * 25,
        });
      }

      if (nextStep >= STEPS.length) {
        setStatus('won');
        audioEngine.playWin();
        triggerWinConfetti();

        const speedBonus = timeLeft * 2;
        const accuracyBonus = Math.max(0, 60 - mistakes * 15);
        const totalScore = Math.min(500, 100 + speedBonus + accuracyBonus);
        const coinsEarned = Math.min(300, 70 + Math.floor(speedBonus / 2) + (mistakes === 0 ? 40 : 0));

        if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
          update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
            currentStep: STEPS.length,
            mistakes,
            progress: 100,
            score: totalScore,
            finished: true,
            finishTime: Date.now(),
          });
        }

        recordMatchResult({
          matchId: matchIdRef.current,
          gameType: 'banhchung',
          coinsEarned,
          scoreEarned: totalScore,
          xpEarned: 40,
          isWin: true,
          summary: `Gói xong Bánh Chưng (+${coinsEarned} xu)`,
        });

        onNotify?.(`🟩 Tuyệt vời! Gói bánh chưng hoàn hảo (+${coinsEarned} xu, +${totalScore} điểm)!`, 'win');
      }
    } else {
      audioEngine.playLose();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback(`❌ Chưa đúng thứ tự! Cần: "${expected.label}"`);
      if (isMultiplayer && rtdb && currentPlayer && roomData?.code) {
        update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
          mistakes: nextMistakes,
        });
      }
    }
  };

  const handleRestart = (newLevel = level) => {
    audioEngine.playClick();
    matchIdRef.current = `single_bc_${Date.now()}`;
    setLevel(newLevel);
    setCurrentStep(0);
    setMistakes(0);
    setTimeLeft(LEVEL_TIME[newLevel]);
    setStatus('playing');
    setFeedback('');
    setShuffledOptions([...STEPS].sort(() => Math.random() - 0.5));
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
        return (b.progress || 0) - (a.progress || 0);
      })
    : [];

  return (
    <div className="container page-transition" style={{ padding: '20px 20px 60px' }}>
      <GameHeader
        title="Thử Thách Gói Bánh Chưng"
        icon="🟩"
        instructions="Thực hiện lần lượt 7 bước gói bánh chưng truyền thống: Chọn lá dong → Trải lá → Gạo nếp → Đậu xanh & thịt → Thêm lớp gạo → Gấp lá vuông → Buộc dây lạt. Bạn có thể KÉO THẢ nguyên liệu vào mâm bánh hoặc BẤM CHỌN trực tiếp trên điện thoại!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {!isMultiplayer && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
          {[
            { id: 'easy', label: 'Dễ (120s)' },
            { id: 'normal', label: 'Bình thường (90s)' },
            { id: 'hard', label: 'Khó (60s)' },
          ].map((lv) => (
            <button
              key={lv.id}
              onClick={() => handleRestart(lv.id)}
              className={`btn-tet ${level === lv.id ? 'btn-gold' : 'btn-outline-gold'}`}
              style={{ padding: '7px 16px', fontSize: '0.84rem' }}
            >
              {lv.label}
            </button>
          ))}
        </div>
      )}

      {isMultiplayer && (
        <div className="tet-card" style={{ padding: '14px 18px', marginBottom: '16px' }}>
          <div style={{ fontSize: '0.85rem', color: '#ffe270', fontWeight: 700, marginBottom: '8px' }}>
            👨‍🍳 Bảng tiến độ gói bánh trực tuyến (Phòng {roomData.code})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {opponents.map((p, idx) => (
              <div key={p.uid} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ width: '24px', fontWeight: 800, color: '#f5c542' }}>#{idx + 1}</span>
                <span>{p.avatar}</span>
                <span style={{ width: '120px', fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.name} {p.online === false ? '(Mất mạng)' : ''}
                </span>
                <div style={{ flex: 1, height: '9px', background: 'rgba(255,255,255,0.12)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div style={{ width: `${p.progress || 0}%`, height: '100%', background: '#84cc16', transition: 'width 0.25s' }} />
                </div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, width: '64px', textAlign: 'right' }}>
                  {p.finished ? `🏆 ${p.score}đ` : `${p.currentStep || 0}/7`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="tet-card" style={{ padding: '22px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', fontSize: '0.9rem', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ color: timeLeft <= 15 ? '#fca5a5' : '#ffe270', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Clock size={16} /> {timeLeft}s
            </span>
            <span style={{ color: '#fde68a' }}>Bước: <strong>{currentStep}/{STEPS.length}</strong></span>
            <span style={{ color: '#86efac' }}>Chính xác: <strong>{accuracy}%</strong></span>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (draggedId) {
                handleAttemptStep(draggedId);
                setDraggedId(null);
              }
            }}
            style={{
              minHeight: '220px',
              borderRadius: '20px',
              border: '2.5px dashed rgba(245, 197, 66, 0.6)',
              background: 'radial-gradient(circle, rgba(245, 197, 66, 0.14), rgba(42, 4, 8, 0.85))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              marginBottom: '16px',
            }}
          >
            <div style={{ fontSize: '4.2rem', marginBottom: '8px' }}>
              {currentStep === 0
                ? '🍽️'
                : currentStep < 3
                  ? '🌿'
                  : currentStep < 6
                    ? '🍚'
                    : currentStep === 6
                      ? '📦'
                      : '🟩'}
            </div>
            <div style={{ fontWeight: 700, color: '#ffe270', fontSize: '1.05rem' }}>
              {status === 'won'
                ? '🎉 Bánh Chưng Vuông Vắn Tuyệt Đẹp!'
                : status === 'lost'
                  ? '⏰ Hết giờ!'
                  : `Bước tiếp theo: ${STEPS[currentStep].label}`}
            </div>
            {status === 'playing' && (
              <p style={{ fontSize: '0.84rem', color: '#fde68a', marginTop: '6px' }}>
                💡 {STEPS[currentStep].hint}
              </p>
            )}
          </div>

          {feedback && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: feedback.startsWith('✅') ? 'rgba(34, 197, 94, 0.18)' : 'rgba(239, 68, 68, 0.18)',
                color: feedback.startsWith('✅') ? '#86efac' : '#fca5a5',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                marginBottom: '12px',
              }}
            >
              {feedback.startsWith('✅') ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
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

        <div className="tet-card" style={{ padding: '22px' }}>
          <h2 style={{ fontSize: '1.12rem', color: '#ffe270', marginBottom: '12px' }}>
            🧺 Nguyên Liệu & Thao Tác (Kéo thả hoặc Bấm chọn)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
            {shuffledOptions.map((step) => {
              const doneIndex = STEPS.findIndex((s) => s.id === step.id);
              const isDone = doneIndex < currentStep;
              return (
                <button
                  key={step.id}
                  draggable={!isDone && status === 'playing'}
                  onDragStart={() => setDraggedId(step.id)}
                  onClick={() => handleAttemptStep(step.id)}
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
                    opacity: isDone ? 0.6 : 1,
                    transition: 'transform 0.15s',
                  }}
                >
                  <span style={{ fontSize: '2rem' }}>{step.emoji}</span>
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, textAlign: 'center' }}>{step.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
