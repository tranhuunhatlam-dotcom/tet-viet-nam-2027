import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Send, Clock, SkipForward, Plus, RotateCcw, Trophy, Sparkles } from 'lucide-react';
import { ref, update, runTransaction } from 'firebase/database';
import GameHeader from '../components/GameHeader';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { rtdb } from '../firebase/config';
import { audioEngine } from '../utils/audio';
import { triggerWinConfetti } from '../utils/effects';
import { INITIAL_WORD_BANK, normalizeVietnamese, getSyllables, validateWordChain } from '../utils/vietnameseWords';

const DIFFICULTIES = {
  easy: { label: 'Dễ (25s)', seconds: 25, strictBank: false },
  normal: { label: 'Bình thường (20s)', seconds: 20, strictBank: false },
  hard: { label: 'Khó (12s • Từ điển chuẩn)', seconds: 12, strictBank: true },
};

export default function WordChainGame({ onBackToGames, onBackHome, onNotify }) {
  const { currentPlayer, recordMatchResult } = usePlayer();
  const { roomData, resetRoomToLobby, leaveRoom } = useRoom();
  const isMultiplayer = Boolean(roomData && (roomData.status === 'PLAYING' || roomData.status === 'playing'));

  const [difficulty, setDifficulty] = useState('normal');
  const [wordBank, setWordBank] = useState(() => new Set(INITIAL_WORD_BANK.map(normalizeVietnamese)));
  const [allowCustomWords, setAllowCustomWords] = useState(true);

  const [singleWord, setSingleWord] = useState('hoa mai');
  const [singleUsed, setSingleUsed] = useState(['hoa mai']);
  const [singleScore, setSingleScore] = useState(0);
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
  const mpEnded = isMultiplayer ? Boolean(gameState.ended) : false;

  const activeTurnUid = isMultiplayer
    ? gameState.turnUid || playersList[0]?.uid
    : null;
  const activePlayer = isMultiplayer
    ? playersList.find((p) => p.uid === activeTurnUid) || playersList[0]
    : null;
  const isMyTurn = isMultiplayer ? !mpEnded && activePlayer?.uid === currentPlayer?.uid : !singleOver;

  // Single player countdown
  useEffect(() => {
    if (isMultiplayer || singleOver) return;
    const t = setTimeout(() => {
      if (singleTime <= 1) {
        setSingleTime(0);
        setSingleOver(true);
        audioEngine.playLose();
        if (singleScore > 0) {
          recordMatchResult({
            matchId: matchIdRef.current,
            gameType: 'wordchain',
            coinsEarned: Math.max(20, Math.floor(singleScore / 2)),
            scoreEarned: singleScore,
            xpEarned: 30,
            isWin: correctCount >= 3,
            summary: `Nối được ${correctCount} từ (${singleScore} điểm)`,
          });
        }
        onNotify?.('⏰ Hết thời gian trả lời!', 'error');
      } else {
        setSingleTime((v) => v - 1);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [isMultiplayer, singleOver, singleTime, singleScore, correctCount, recordMatchResult, onNotify]);

  // Multiplayer turn timer + automatic timeout handling via transaction
  const [mpTimeLeft, setMpTimeLeft] = useState(DIFFICULTIES.normal.seconds);
  useEffect(() => {
    if (!isMultiplayer || mpEnded || !gameState.turnStartedAt) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - gameState.turnStartedAt) / 1000);
      const rem = Math.max(0, DIFFICULTIES.normal.seconds - elapsed);
      setMpTimeLeft(rem);

      // Host or active player advances turn when timer expires
      if (rem === 0 && (currentPlayer?.uid === roomData.hostId || isMyTurn) && rtdb && roomData?.code) {
        const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
        runTransaction(gsRef, (curr) => {
          if (!curr || curr.ended) return curr;
          const nowElapsed = Math.floor((Date.now() - (curr.turnStartedAt || 0)) / 1000);
          if (nowElapsed < DIFFICULTIES.normal.seconds) return curr;

          const activeIds = playersList.filter((p) => !p.eliminated).map((p) => p.uid);
          const idx = activeIds.indexOf(curr.turnUid);
          const nextUid = activeIds[(idx + 1) % Math.max(1, activeIds.length)] || activeIds[0];
          const nextRound = (curr.round || 1) + 1;
          return {
            ...curr,
            turnUid: nextUid,
            turnStartedAt: Date.now(),
            round: nextRound,
            ended: nextRound > 12,
          };
        });
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isMultiplayer, mpEnded, gameState.turnStartedAt, currentPlayer?.uid, roomData?.hostId, roomData?.code, isMyTurn, playersList]);

  // Record multiplayer match result once when game ends
  useEffect(() => {
    if (!isMultiplayer || !mpEnded || !currentPlayer) return;
    const myScore = roomData.players?.[currentPlayer.uid]?.score || 0;
    const sorted = [...playersList].sort((a, b) => (b.score || 0) - (a.score || 0));
    const isWinner = sorted[0]?.uid === currentPlayer.uid;
    recordMatchResult({
      matchId: matchIdRef.current,
      gameType: 'wordchain',
      coinsEarned: isWinner ? 90 : 35,
      scoreEarned: myScore,
      xpEarned: isWinner ? 45 : 25,
      isWin: isWinner,
      summary: `Nối Từ Online (${myScore} điểm)`,
    });
  }, [isMultiplayer, mpEnded, currentPlayer, roomData?.players, playersList, recordMatchResult]);

  const handleChangeDifficulty = (diffKey) => {
    audioEngine.playClick();
    setDifficulty(diffKey);
    setAllowCustomWords(!DIFFICULTIES[diffKey].strictBank);
    matchIdRef.current = `single_wc_${Date.now()}`;
    setSingleWord('hoa mai');
    setSingleUsed(['hoa mai']);
    setSingleScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setSingleTime(DIFFICULTIES[diffKey].seconds);
    setSingleOver(false);
    setFeedback('');
    setInputWord('');
  };

  const handleSubmitWord = async (e) => {
    e.preventDefault();
    if (!isMyTurn) return;

    const usedSet = new Set(usedWordsList.map(normalizeVietnamese));
    const check = validateWordChain(currentWord, inputWord, usedSet, wordBank);

    if (!check.ok) {
      audioEngine.playLose();
      setWrongCount((w) => w + 1);
      setFeedback(`❌ ${check.reason}`);
      return;
    }

    if (!check.inBank && (!allowCustomWords || DIFFICULTIES[difficulty].strictBank)) {
      audioEngine.playLose();
      setWrongCount((w) => w + 1);
      setFeedback(`❌ Từ "${check.normalized}" chưa có trong ngân hàng từ vựng chuẩn.`);
      return;
    }

    const ptsPerWord = difficulty === 'hard' ? 40 : difficulty === 'normal' ? 25 : 15;

    if (isMultiplayer && rtdb && roomData?.code && currentPlayer) {
      const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
      const txResult = await runTransaction(gsRef, (curr) => {
        if (!curr || curr.ended) return curr;
        // Strict turn & duplicate validation inside atomic transaction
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
          ended: nextRound > 12,
        };
      });

      if (!txResult.committed) {
        audioEngine.playLose();
        setFeedback('❌ Không thể gửi: đã hết lượt hoặc từ vừa bị trùng!');
        return;
      }

      audioEngine.playWin();
      setCorrectCount((c) => c + 1);
      setInputWord('');
      setFeedback(`✅ Tuyệt vời! "${check.normalized}" hợp lệ!`);
      const myCurrentScore = roomData.players?.[currentPlayer.uid]?.score || 0;
      await update(ref(rtdb, `rooms/${roomData.code}/players/${currentPlayer.uid}`), {
        score: Math.min(1000, myCurrentScore + ptsPerWord),
      });
    } else {
      audioEngine.playWin();
      if (!check.inBank) {
        setWordBank((prev) => new Set(prev).add(check.normalized));
      }
      setCorrectCount((c) => c + 1);
      setInputWord('');
      setFeedback(`✅ Tuyệt vời! "${check.normalized}" hợp lệ!`);

      const nextUsed = [...singleUsed, check.normalized];
      const nextUsedSet = new Set(nextUsed.map(normalizeVietnamese));
      const userParts = getSyllables(check.normalized);
      const botStart = userParts[userParts.length - 1];

      const botReply = Array.from(wordBank).find((w) => {
        if (nextUsedSet.has(w)) return false;
        const parts = getSyllables(w);
        return parts[0] === botStart;
      });

      setSingleScore((s) => s + ptsPerWord);
      setSingleTime(DIFFICULTIES[difficulty].seconds);

      if (botReply) {
        setSingleUsed([...nextUsed, botReply]);
        setSingleWord(botReply);
      } else {
        setSingleUsed(nextUsed);
        setSingleOver(true);
        triggerWinConfetti();
        const bonus = singleScore + ptsPerWord + 100;
        recordMatchResult({
          matchId: matchIdRef.current,
          gameType: 'wordchain',
          coinsEarned: 100,
          scoreEarned: bonus,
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
    if (isMultiplayer && rtdb && roomData?.code && currentPlayer) {
      const gsRef = ref(rtdb, `rooms/${roomData.code}/gameState`);
      await runTransaction(gsRef, (curr) => {
        if (!curr || curr.ended || curr.turnUid !== currentPlayer.uid) return curr;
        const activeIds = playersList.filter((p) => !p.eliminated).map((p) => p.uid);
        const curIdx = activeIds.indexOf(currentPlayer.uid);
        const nextUid = activeIds[(curIdx + 1) % Math.max(1, activeIds.length)] || currentPlayer.uid;
        return {
          ...curr,
          turnUid: nextUid,
          turnStartedAt: Date.now(),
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
        instructions="Đưa ra một cụm từ tiếng Việt hợp lệ (ít nhất 2 tiếng) bắt đầu bằng tiếng cuối cùng của từ hiện tại. Ví dụ: 'Hoa mai' → 'Mai vàng' → 'Vàng bạc'. Không được lặp lại từ đã dùng!"
        onBackToGames={isMultiplayer ? undefined : onBackToGames}
        onBackHome={onBackHome}
      />

      {!isMultiplayer && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
          {Object.entries(DIFFICULTIES).map(([key, cfg]) => (
            <button
              key={key}
              onClick={() => handleChangeDifficulty(key)}
              className={`btn-tet ${difficulty === key ? 'btn-gold' : 'btn-outline-gold'}`}
              style={{ padding: '7px 14px', fontSize: '0.84rem' }}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      )}

      <div className="tet-card" style={{ maxWidth: '760px', margin: '0 auto', padding: '26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', gap: '14px', fontSize: '0.92rem' }}>
            <span style={{ color: '#86efac', fontWeight: 700 }}>Đúng: {correctCount}</span>
            <span style={{ color: '#fca5a5', fontWeight: 700 }}>Sai: {wrongCount}</span>
            {!isMultiplayer && <span style={{ color: '#ffe270', fontWeight: 700 }}>Điểm: {singleScore}</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {!DIFFICULTIES[difficulty].strictBank && (
              <label style={{ fontSize: '0.8rem', color: '#fde68a', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={allowCustomWords}
                  onChange={(e) => setAllowCustomWords(e.target.checked)}
                />
                <Plus size={13} /> Cho phép thêm từ mới
              </label>
            )}
            <span
              style={{
                padding: '5px 12px',
                borderRadius: '999px',
                background: 'rgba(245, 197, 66, 0.2)',
                color: '#ffe270',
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
                    color: active ? '#ffe270' : '#fff8eb',
                  }}
                >
                  {p.avatar} {p.name} ({p.score || 0}đ) {active && '🎙️'} {p.online === false && '○'}
                </div>
              );
            })}
          </div>
        )}

        <div
          className="tet-paper-card"
          style={{ padding: '26px 20px', textAlign: 'center', marginBottom: '20px' }}
        >
          <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#b8111a', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Từ Hiện Tại {isMultiplayer && !mpEnded ? `• Lượt ${gameState.round || 1}/12` : ''}
          </div>
          <div className="font-display" style={{ fontSize: 'clamp(1.8rem, 4.5vw, 2.8rem)', fontWeight: 800, color: '#4a040c', margin: '8px 0' }}>
            {currentWord.toUpperCase()}
          </div>
          <div style={{ fontSize: '0.95rem', color: '#6b3a3e', fontWeight: 600 }}>
            Tiếng cần nối tiếp: <strong style={{ color: '#b8111a', fontSize: '1.1rem' }}>“{lastSyllable}”</strong>
          </div>
        </div>

        {mpEnded ? (
          <div className="tet-card" style={{ padding: '20px', textAlign: 'center', marginBottom: '18px' }}>
            <Trophy size={40} color="#f5c542" style={{ marginBottom: '8px' }} />
            <h3 className="font-display text-gold-gradient" style={{ fontSize: '1.5rem', marginBottom: '10px' }}>
              Kết Quả Trận Đấu Nối Từ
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
          <form onSubmit={handleSubmitWord} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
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
                minWidth: '210px',
                padding: '13px 16px',
                borderRadius: '999px',
                border: '1.5px solid rgba(245, 197, 66, 0.55)',
                background: 'rgba(42, 4, 8, 0.85)',
                color: '#fff8eb',
                fontSize: '1rem',
              }}
            />
            <button type="submit" disabled={!isMyTurn || !inputWord.trim()} className="btn-tet btn-gold">
              <Send size={17} /> Gửi Từ
            </button>
            <button type="button" onClick={handlePassTurn} disabled={!isMyTurn} className="btn-tet btn-outline-gold">
              <SkipForward size={17} /> Bỏ Lượt
            </button>
          </form>
        ) : (
          <div style={{ textAlign: 'center', marginBottom: '18px' }}>
            <div style={{ color: '#ffe270', fontWeight: 700, fontSize: '1.1rem', marginBottom: '12px' }}>
              <Sparkles size={18} style={{ verticalAlign: 'middle' }} /> Kết thúc lượt chơi! Tổng điểm: {singleScore}
            </div>
            <button onClick={() => handleChangeDifficulty(difficulty)} className="btn-tet btn-gold">
              <RotateCcw size={17} /> Chơi Ván Mới
            </button>
          </div>
        )}

        {feedback && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              background: feedback.startsWith('✅') ? 'rgba(34, 197, 94, 0.16)' : 'rgba(239, 68, 68, 0.16)',
              color: feedback.startsWith('✅') ? '#86efac' : '#fca5a5',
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
            Chuỗi từ đã nối ({usedWordsList.length}):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {usedWordsList.slice(-14).map((w, i) => (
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
