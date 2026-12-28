import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Clock,
  SkipForward,
  Plus,
  RotateCcw,
  Trophy,
  Sparkles,
  Lightbulb,
  Flame,
  Heart,
  Zap,
} from 'lucide-react';
import { ref, update, runTransaction } from 'firebase/database';
import GameHeader from '../components/GameHeader';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { rtdb } from '../firebase/config';
import { audioEngine } from '../utils/audio';
import { triggerWinConfetti } from '../utils/effects';
import {
  INITIAL_WORD_BANK,
  normalizeVietnamese,
  getSyllables,
  validateWordChain,
  findHintWord,
} from '../utils/vietnameseWords';

const DIFFICULTIES = {
  easy: { label: 'Dễ (25s)', seconds: 25, strictBank: false },
  normal: { label: 'Trung bình (20s)', seconds: 20, strictBank: false },
  hard: { label: 'Khó (12s • Từ điển chuẩn)', seconds: 12, strictBank: true },
};

const SINGLE_MODES = [
  { id: '1vs1', label: '⚔️ Đấu 1vs1 (AI)' },
  { id: 'survival', label: '❤️ Sinh tồn (3 Tim)' },
];

function getTurnDuration(baseSeconds, roundNum) {
  if (roundNum >= 9) return Math.max(8, baseSeconds - 8);
  if (roundNum >= 5) return Math.max(10, baseSeconds - 5);
  return baseSeconds;
}

export default function WordChainGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const [difficulty, setDifficulty] = useState('normal');
  const [singleMode, setSingleMode] = useState('1vs1'); // 1vs1 | survival
  const [wordBank, setWordBank] = useState(() => new Set(INITIAL_WORD_BANK.map(normalizeVietnamese)));
  const [allowCustomWords, setAllowCustomWords] = useState(true);

  const [singleWord, setSingleWord] = useState('hoa mai');
  const [singleUsed, setSingleUsed] = useState(['hoa mai']);
  const [singleScore, setSingleScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [round, setRound] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [singleTime, setSingleTime] = useState(DIFFICULTIES.normal.seconds);
  const [singleOver, setSingleOver] = useState(false);

  const [inputWord, setInputWord] = useState('');
  const [feedback, setFeedback] = useState('');
  const matchIdRef = useRef(roomData?.matchId || '');

  useEffect(() => {
    if (!matchIdRef.current) {
      matchIdRef.current = `single_wc_${Date.now()}`;
    }
  }, []);

  const playersList = useMemo(
    () =>
      isMultiplayer
        ? Object.values(roomData.players || {}).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
        : [],
    [isMultiplayer, roomData?.players]
  );
  const gameState = roomData?.gameState || {};
  const currentWord = isMultiplayer ? gameState.currentWord || 'Hoa mai' : singleWord;
  const usedWordsList = isMultiplayer ? gameState.usedWords || ['hoa mai'] : singleUsed;
  const mpRound = isMultiplayer ? gameState.round || 1 : round;
  const mpEnded = isMultiplayer ? Boolean(gameState.ended) : false;
  const mpIsSurvival = isMultiplayer && roomData?.wordMode === 'elimination';

  const activeTurnUid = isMultiplayer ? gameState.turnUid || playersList[0]?.uid : null;
  const activePlayer = isMultiplayer
    ? playersList.find((p) => p.uid === activeTurnUid) || playersList[0]
    : null;
  const isMyTurn = isMultiplayer ? !mpEnded && activePlayer?.uid === currentPlayer?.uid : !singleOver;

  const currentTurnDuration = getTurnDuration(
    isMultiplayer ? DIFFICULTIES.normal.seconds : DIFFICULTIES[difficulty].seconds,
    mpRound
  );
  const isSpeedRound = mpRound >= 5;

  // Single player countdown
  useEffect(() => {
    if (isMultiplayer || singleOver) return;
    const t = setTimeout(() => {
      if (singleTime <= 1) {
        audioEngine.playLose();
        if (singleMode === 'survival' && lives > 1) {
          setLives((l) => l - 1);
          setCombo(0);
          setWrongCount((w) => w + 1);
          setSingleTime(currentTurnDuration);
          setFeedback('⏰ Hết giờ! Bạn mất 1 tim!');
        } else {
          setSingleTime(0);
          setLives(0);
          setSingleOver(true);
          if (singleScore > 0) {
            recordMatchResult({
              matchId: matchIdRef.current,
              gameType: 'wordchain',
              coinsEarned: Math.max(20, Math.floor(singleScore / 2)),
              scoreEarned: singleScore,
              xpEarned: 30,
              isWin: correctCount >= 4,
              summary: `Nối được ${correctCount} từ (${singleScore} điểm)`,
            });
          }
          onNotify?.('⏰ Hết thời gian! Kết thúc trận Nối Từ.', 'error');
        }
      } else {
        setSingleTime((v) => v - 1);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [
    isMultiplayer,
    singleOver,
    singleTime,
    singleMode,
    lives,
    currentTurnDuration,
    singleScore,
    correctCount,
    recordMatchResult,
    onNotify,
  ]);

  // Multiplayer turn timer + safe timeout handling
  const [mpTimeLeft, setMpTimeLeft] = useState(DIFFICULTIES.normal.seconds);
  useEffect(() => {
    if (!isMultiplayer || mpEnded || !gameState.turnStartedAt) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - gameState.turnStartedAt) / 1000);
      const rem = Math.max(0, currentTurnDuration - elapsed);
      setMpTimeLeft(rem);

      if (rem === 0 && currentPlayer?.uid === roomData?.hostId && rtdb && roomData?.code) {
        const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
        runTransaction(gsRef, (curr) => {
          if (!curr || curr.ended) return curr;
          const nowElapsed = Math.floor((Date.now() - (curr.turnStartedAt || 0)) / 1000);
          if (nowElapsed < currentTurnDuration) return curr;

          const activeIds = playersList.filter((p) => !p.eliminated).map((p) => p.uid);
          const idx = activeIds.indexOf(curr.turnUid);
          const nextUid = activeIds[(idx + 1) % Math.max(1, activeIds.length)] || activeIds[0];
          const nextRound = (curr.round || 1) + 1;
          return {
            ...curr,
            turnUid: nextUid,
            turnStartedAt: Date.now(),
            round: nextRound,
            ended: nextRound > 15 || activeIds.length <= 1,
          };
        });
      }
    }, 500);
    return () => clearInterval(interval);
  }, [
    isMultiplayer,
    mpEnded,
    gameState.turnStartedAt,
    currentTurnDuration,
    currentPlayer?.uid,
    roomData?.hostId,
    roomData?.code,
    playersList,
  ]);

  // Record multiplayer match result once when game ends
  useEffect(() => {
    if (!isMultiplayer || !mpEnded || !currentPlayer) return;
    const myScore = roomData.players?.[currentPlayer.uid]?.score || 0;
    const sorted = [...playersList].sort((a, b) => (b.score || 0) - (a.score || 0));
    const isWinner = sorted[0]?.uid === currentPlayer.uid;
    recordMatchResult({
      matchId: matchIdRef.current,
      gameType: 'wordchain',
      coinsEarned: isWinner ? 95 : 35,
      scoreEarned: myScore,
      xpEarned: isWinner ? 50 : 25,
      isWin: isWinner,
      summary: `Nối Từ Online (${myScore} điểm)`,
    });
  }, [isMultiplayer, mpEnded, currentPlayer, roomData?.players, playersList, recordMatchResult]);

  const resetSingle = (nextDiff = difficulty, nextMode = singleMode) => {
    audioEngine.playClick();
    setDifficulty(nextDiff);
    setSingleMode(nextMode);
    setAllowCustomWords(!DIFFICULTIES[nextDiff].strictBank);
    matchIdRef.current = `single_wc_${Date.now()}`;
    setSingleWord('hoa mai');
    setSingleUsed(['hoa mai']);
    setSingleScore(0);
    setCombo(0);
    setLives(3);
    setHintsLeft(2);
    setRound(1);
    setCorrectCount(0);
    setWrongCount(0);
    setSingleTime(DIFFICULTIES[nextDiff].seconds);
    setSingleOver(false);
    setFeedback('');
    setInputWord('');
  };

  const handleUseHint = () => {
    if (!isMyTurn || hintsLeft <= 0) return;
    audioEngine.playClick();
    const usedSet = new Set(usedWordsList.map(normalizeVietnamese));
    const hint = findHintWord(currentWord, usedSet, wordBank);
    if (hint) {
      setHintsLeft((h) => h - 1);
      setInputWord(hint);
      setFeedback(`💡 Gợi ý: "${hint}" (còn ${hintsLeft - 1} lượt gợi ý)`);
    } else {
      onNotify?.('Không còn từ gợi ý phù hợp trong ngân hàng từ!', 'info');
    }
  };

  const handleSubmitWord = async (e) => {
    e.preventDefault();
    if (!isMyTurn) return;

    const usedSet = new Set(usedWordsList.map(normalizeVietnamese));
    const check = validateWordChain(currentWord, inputWord, usedSet, wordBank);

    if (!check.ok) {
      audioEngine.playLose();
      setWrongCount((w) => w + 1);
      setCombo(0);
      if (!isMultiplayer && singleMode === 'survival') {
        if (lives <= 1) {
          setLives(0);
          setSingleOver(true);
          setFeedback(`❌ ${check.reason} — Hết tim!`);
        } else {
          setLives((l) => l - 1);
          setFeedback(`❌ ${check.reason} (Mất 1 tim)`);
        }
      } else {
        setFeedback(`❌ ${check.reason}`);
      }
      return;
    }

    if (!check.inBank && (!allowCustomWords || DIFFICULTIES[difficulty].strictBank)) {
      audioEngine.playLose();
      setWrongCount((w) => w + 1);
      setCombo(0);
      setFeedback(`❌ Từ "${check.normalized}" chưa có trong ngân hàng từ vựng chuẩn.`);
      return;
    }

    const nextCombo = combo + 1;
    const basePts = difficulty === 'hard' ? 40 : difficulty === 'normal' ? 25 : 15;
    const comboBonus = Math.min(30, (nextCombo - 1) * 5);
    const ptsEarned = basePts + comboBonus;

    if (isMultiplayer && rtdb && roomData?.code && currentPlayer) {
      const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
      const txResult = await runTransaction(gsRef, (curr) => {
        if (!curr || curr.ended) return curr;
        if (curr.turnUid !== currentPlayer.uid) return;
        const currUsed = new Set((curr.usedWords || []).map(normalizeVietnamese));
        if (currUsed.has(check.normalized)) return;

        const prevParts = getSyllables(curr.currentWord || 'hoa mai');
        const nextParts = getSyllables(check.normalized);
        if (nextParts[0] !== prevParts[prevParts.length - 1]) return;

        const activeIds = playersList.filter((p) => !p.eliminated).map((p) => p.uid);
        const curIdx = activeIds.indexOf(currentPlayer.uid);
        const nextUid = activeIds[(curIdx + 1) % Math.max(1, activeIds.length)] || currentPlayer.uid;
        const nextRound = (curr.round || 1) + 1;

        return {
          ...curr,
          currentWord: check.normalized,
          usedWords: [...(curr.usedWords || []), check.normalized],
          turnUid: nextUid,
          turnStartedAt: Date.now(),
          round: nextRound,
          ended: nextRound > 15,
        };
      });

      if (!txResult.committed) {
        audioEngine.playLose();
        setFeedback('❌ Không thể gửi: đã hết lượt hoặc từ vừa bị trùng!');
        return;
      }

      if (nextCombo >= 3) audioEngine.playCombo();
      else audioEngine.playWin();

      setCombo(nextCombo);
      setCorrectCount((c) => c + 1);
      setInputWord('');
      setFeedback(`✅ "${check.normalized}" (+${ptsEarned}đ${nextCombo >= 2 ? ` • Combo x${nextCombo}` : ''})`);
      const myCurrentScore = roomData.players?.[currentPlayer.uid]?.score || 0;
      await update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
        score: Math.min(600, myCurrentScore + ptsEarned),
      });
    } else {
      if (nextCombo >= 3) audioEngine.playCombo();
      else audioEngine.playWin();

      if (!check.inBank) {
        setWordBank((prev) => new Set(prev).add(check.normalized));
      }
      setCombo(nextCombo);
      setCorrectCount((c) => c + 1);
      setInputWord('');
      setFeedback(`✅ "${check.normalized}" (+${ptsEarned}đ${nextCombo >= 2 ? ` • Combo x${nextCombo}` : ''})`);

      const nextUsed = [...singleUsed, check.normalized];
      const nextUsedSet = new Set(nextUsed.map(normalizeVietnamese));
      const userParts = getSyllables(check.normalized);
      const botStart = userParts[userParts.length - 1];

      const botReply = Array.from(wordBank).find((w) => {
        if (nextUsedSet.has(w)) return false;
        const parts = getSyllables(w);
        return parts[0] === botStart;
      });

      const nextRound = round + 1;
      setRound(nextRound);
      setSingleScore((s) => s + ptsEarned);
      setSingleTime(getTurnDuration(DIFFICULTIES[difficulty].seconds, nextRound));

      if (botReply) {
        setSingleUsed([...nextUsed, botReply]);
        setSingleWord(botReply);
      } else {
        setSingleUsed(nextUsed);
        setSingleOver(true);
        triggerWinConfetti();
        const finalPts = singleScore + ptsEarned + 100;
        recordMatchResult({
          matchId: matchIdRef.current,
          gameType: 'wordchain',
          coinsEarned: 100,
          scoreEarned: finalPts,
          xpEarned: 50,
          isWin: true,
          summary: `Thắng AI Nối Từ (+100 xu)`,
        });
        onNotify?.('🏆 Bạn đã đánh bại AI Nối Từ! Nhận +100 xu!', 'win');
      }
    }
  };

  const handlePassTurn = async () => {
    if (!isMyTurn) return;
    audioEngine.playClick();
    setCombo(0);
    if (isMultiplayer && rtdb && roomData?.code && currentPlayer) {
      if (mpIsSurvival) {
        await update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
          eliminated: true,
        });
      }
      const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
      await runTransaction(gsRef, (curr) => {
        if (!curr || curr.ended || curr.turnUid !== currentPlayer.uid) return curr;
        const activeIds = playersList
          .filter((p) => !p.eliminated && (!mpIsSurvival || p.uid !== currentPlayer.uid))
          .map((p) => p.uid);
        const curIdx = activeIds.indexOf(currentPlayer.uid);
        const nextUid = activeIds[(curIdx + 1) % Math.max(1, activeIds.length)] || activeIds[0];
        return {
          ...curr,
          turnUid: nextUid || currentPlayer.uid,
          turnStartedAt: Date.now(),
          ended: activeIds.length === 0 || (mpIsSurvival && activeIds.length <= 1),
        };
      });
    } else {
      setSingleOver(true);
    }
  };

  const lastSyllable = getSyllables(currentWord).slice(-1)[0] || '';
  const mpStandings = isMultiplayer
    ? [...playersList].sort((a, b) => (b.score || 0) - (a.score || 0))
    : [];

  return (
    <div className="container page-transition" style={{ padding: '20px 20px 60px' }}>
      <GameHeader
        title="Nối Từ Siêu Tốc"
        icon="🔤"
        instructions="Nhập cụm từ tiếng Việt hợp lệ (ít nhất 2 tiếng) bắt đầu bằng tiếng cuối của từ hiện tại. Trả lời đúng liên tiếp để tích Combo! Từ vòng 5 trở đi sẽ vào Vòng Tăng Tốc (giảm thời gian mỗi lượt). Bạn có 2 lượt Gợi ý miễn phí mỗi trận."
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {!isMultiplayer && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
            {SINGLE_MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => resetSingle(difficulty, m.id)}
                className={`btn-tet ${singleMode === m.id ? 'btn-red' : 'btn-outline-gold'}`}
                style={{ padding: '7px 14px', fontSize: '0.84rem' }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
            {Object.entries(DIFFICULTIES).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => resetSingle(key, singleMode)}
                className={`btn-tet ${difficulty === key ? 'btn-gold' : 'btn-outline-gold'}`}
                style={{ padding: '6px 13px', fontSize: '0.82rem' }}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="tet-card" style={{ maxWidth: '780px', margin: '0 auto', padding: '24px' }}>
        {/* Arena HUD */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
          <div style={{ display: 'flex', gap: '12px', fontSize: '0.9rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {!isMultiplayer && singleMode === 'survival' && (
              <span style={{ display: 'inline-flex', gap: '3px', color: '#ef4444' }}>
                {[0, 1, 2].map((i) => (
                  <Heart key={i} size={16} fill={i < lives ? '#ef4444' : 'transparent'} />
                ))}
              </span>
            )}
            <span style={{ color: '#86efac', fontWeight: 700 }}>Đúng: {correctCount}</span>
            <span style={{ color: '#fca5a5', fontWeight: 700 }}>Sai: {wrongCount}</span>
            {!isMultiplayer && <span style={{ color: '#ffe270', fontWeight: 700 }}>⭐ {singleScore}đ</span>}
            {combo >= 2 && (
              <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'rgba(249,115,22,0.28)', color: '#fdba74', fontWeight: 800, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Flame size={13} /> Combo x{combo}
              </span>
            )}
            {isSpeedRound && (
              <span style={{ padding: '2px 8px', borderRadius: '999px', background: 'rgba(239,68,68,0.28)', color: '#fca5a5', fontWeight: 800, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <Zap size={13} /> Tăng Tốc
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {!DIFFICULTIES[difficulty].strictBank && (
              <label style={{ fontSize: '0.78rem', color: '#fde68a', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowCustomWords}
                  onChange={(e) => setAllowCustomWords(e.target.checked)}
                />
                <Plus size={12} /> Thêm từ mới
              </label>
            )}
            <span
              style={{
                padding: '5px 12px',
                borderRadius: '999px',
                background: (isMultiplayer ? mpTimeLeft : singleTime) <= 5 ? 'rgba(239,68,68,0.35)' : 'rgba(245, 197, 66, 0.2)',
                color: (isMultiplayer ? mpTimeLeft : singleTime) <= 5 ? '#fca5a5' : '#ffe270',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Clock size={15} /> {isMultiplayer ? mpTimeLeft : singleTime}s
            </span>
          </div>
        </div>

        {isMultiplayer && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px', justifyContent: 'center' }}>
            {playersList.map((p) => {
              const active = p.uid === activeTurnUid && !mpEnded;
              return (
                <div
                  key={p.uid}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: active ? '2px solid #f5c542' : '1px solid rgba(255,255,255,0.2)',
                    background: active ? 'rgba(245, 197, 66, 0.22)' : 'rgba(42,4,8,0.6)',
                    fontSize: '0.84rem',
                    fontWeight: active ? 800 : 500,
                    color: p.eliminated ? '#fca5a5' : active ? '#ffe270' : '#fff8eb',
                    opacity: p.eliminated ? 0.55 : 1,
                  }}
                >
                  {p.avatar} {p.name} ({p.score || 0}đ) {active && '🎙️'} {p.eliminated && '💀'}
                </div>
              );
            })}
          </div>
        )}

        <div
          className="tet-paper-card"
          style={{ padding: '24px 20px', textAlign: 'center', marginBottom: '20px' }}
        >
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b8111a', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Từ Hiện Tại • Vòng {mpRound}{isMultiplayer ? '/15' : ''}
          </div>
          <div className="font-display" style={{ fontSize: 'clamp(1.8rem, 4.5vw, 2.8rem)', fontWeight: 800, color: '#4a040c', margin: '8px 0' }}>
            {currentWord.toUpperCase()}
          </div>
          <div style={{ fontSize: '0.95rem', color: '#6b3a3e', fontWeight: 600 }}>
            Tiếng cần nối tiếp: <strong style={{ color: '#b8111a', fontSize: '1.12rem' }}>“{lastSyllable}”</strong>
          </div>
        </div>

        {mpEnded ? (
          <div className="tet-card" style={{ padding: '20px', textAlign: 'center', marginBottom: '18px' }}>
            <Trophy size={40} color="#f5c542" style={{ marginBottom: '8px' }} />
            <h3 className="font-display text-gold-gradient" style={{ fontSize: '1.5rem', marginBottom: '10px' }}>
              Kết Quả Đấu Trường Nối Từ
            </h3>
            <div style={{ maxWidth: '340px', margin: '0 auto 14px', textAlign: 'left', fontSize: '0.9rem' }}>
              {mpStandings.map((p, idx) => (
                <div key={p.uid} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', background: 'rgba(255,255,255,0.06)', borderRadius: '8px', marginBottom: '5px' }}>
                  <span>#{idx + 1} {p.avatar} {p.name}</span>
                  <strong style={{ color: '#ffe270' }}>{p.score || 0} điểm</strong>
                </div>
              ))}
            </div>
          </div>
        ) : !singleOver ? (
          <form onSubmit={handleSubmitWord} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
            <input
              type="text"
              value={inputWord}
              onChange={(e) => setInputWord(e.target.value)}
              disabled={!isMyTurn}
              placeholder={
                isMyTurn
                  ? `Nhập từ bắt đầu bằng "${lastSyllable}..."`
                  : `Đang chờ lượt của ${activePlayer?.name || 'đối thủ'}...`
              }
              style={{
                flex: 1,
                minWidth: '200px',
                padding: '12px 16px',
                borderRadius: '999px',
                border: '1.5px solid rgba(245, 197, 66, 0.55)',
                background: 'rgba(42, 4, 8, 0.85)',
                color: '#fff8eb',
                fontSize: '1rem',
              }}
            />
            <button type="submit" disabled={!isMyTurn || !inputWord.trim()} className="btn-tet btn-gold">
              <Send size={17} /> Gửi
            </button>
            <button
              type="button"
              onClick={handleUseHint}
              disabled={!isMyTurn || hintsLeft <= 0}
              className="btn-tet btn-outline-gold"
              title="Gợi ý 1 từ hợp lệ"
            >
              <Lightbulb size={17} /> Gợi ý ({hintsLeft})
            </button>
            <button type="button" onClick={handlePassTurn} disabled={!isMyTurn} className="btn-tet btn-red">
              <SkipForward size={17} /> Bỏ Lượt
            </button>
          </form>
        ) : (
          <div style={{ textAlign: 'center', marginBottom: '18px' }}>
            <div style={{ color: '#ffe270', fontWeight: 700, fontSize: '1.1rem', marginBottom: '12px' }}>
              <Sparkles size={18} style={{ verticalAlign: 'middle' }} /> Kết thúc trận! Tổng điểm: {singleScore} ({correctCount} từ đúng)
            </div>
            <button onClick={() => resetSingle(difficulty, singleMode)} className="btn-tet btn-gold">
              <RotateCcw size={17} /> Chơi Ván Mới
            </button>
          </div>
        )}

        {feedback && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              background: feedback.startsWith('✅') || feedback.startsWith('💡')
                ? 'rgba(34, 197, 94, 0.16)'
                : 'rgba(239, 68, 68, 0.16)',
              color: feedback.startsWith('❌') ? '#fca5a5' : '#86efac',
              fontSize: '0.9rem',
              fontWeight: 600,
              marginBottom: '16px',
            }}
          >
            {feedback}
          </div>
        )}

        <div>
          <div style={{ fontSize: '0.84rem', color: '#fde68a', marginBottom: '8px', fontWeight: 600 }}>
            Thống kê chuỗi từ đã dùng ({usedWordsList.length}):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {usedWordsList.slice(-16).map((w, i) => (
              <span
                key={`${w}_${i}`}
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: 'rgba(245, 197, 66, 0.14)',
                  border: '1px solid rgba(245, 197, 66, 0.3)',
                  fontSize: '0.82rem',
                  color: '#ffe270',
                }}
              >
                {w}
              </span>
            ))}
          </div>
        </div>

        {isMultiplayer && (
          <div style={{ marginTop: '20px', textAlign: 'center', display: 'flex', justifyContent: 'center', gap: '10px' }}>
            {roomData.hostId === currentPlayer?.uid && (
              <button onClick={resetRoomToLobby} className="btn-tet btn-outline-gold" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
                <Trophy size={15} /> Về Phòng Chờ
              </button>
            )}
            <button onClick={leaveRoom} className="btn-tet btn-red" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
              Rời Phòng
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
