import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  onSnapshot,
  collection,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { ref, set, onDisconnect, onValue, serverTimestamp as rtdbTimestamp } from 'firebase/database';
import { auth, db, rtdb, isFirebaseConfigured } from '../firebase/config';
import { getLevelInfo, computeEarnedBadges, GAME_MAX_REWARDS } from '../utils/progression';

const PlayerContext = createContext(null);

export const AVATAR_OPTIONS = ['🐐', '🏮', '🧧', '🌼', '🌸', '🐉', '🍉', '🎋'];
const GUEST_STORAGE_KEY = 'tet2027_guest_progress_v1';

function mapFirebaseAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'Email này đã được đăng ký. Vui lòng đăng nhập!';
  if (code === 'auth/invalid-email') return 'Địa chỉ email không hợp lệ.';
  if (code === 'auth/weak-password') return 'Mật khẩu phải có ít nhất 6 ký tự.';
  if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (code === 'auth/too-many-requests') return 'Thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
  return err?.message || 'Đã xảy ra lỗi xác thực. Vui lòng thử lại.';
}

export function PlayerProvider({ children }) {
  const [currentPlayer, setCurrentPlayer] = useState(null);
  const [gameHistory, setGameHistory] = useState([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [onlineUsersMap, setOnlineUsersMap] = useState({});
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [claimedMatches, setClaimedMatches] = useState(new Set());
  const [pendingGuestData, setPendingGuestData] = useState(() => {
    try {
      const raw = localStorage.getItem(GUEST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Listen to Firebase Auth + Firestore Profile + gameHistory
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setAuthLoading(false);
      setLeaderboardLoading(false);
      return;
    }

    let unsubProfile = null;
    let unsubHistory = null;
    let unsubConnected = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubHistory) {
        unsubHistory();
        unsubHistory = null;
      }
      if (unsubConnected) {
        unsubConnected();
        unsubConnected = null;
      }

      if (!user) {
        setCurrentPlayer(null);
        setGameHistory([]);
        setAuthLoading(false);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const nowIso = new Date().toISOString();
        const defaultProfile = {
          uid: user.uid,
          username: user.displayName || 'Khách Xuân 2027',
          email: user.email || '',
          avatar: '🐐',
          coins: 1000,
          totalScore: 0,
          xp: 0,
          level: 1,
          gamesPlayed: 0,
          gamesWon: 0,
          badges: ['Người chơi mới'],
          gameScores: { race: 0, banhchung: 0, wordchain: 0, kitchen: 0 },
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(userRef, defaultProfile);
      }

      unsubProfile = onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setCurrentPlayer({
            uid: user.uid,
            name: data.username || data.name || 'Người chơi',
            score: data.totalScore ?? data.score ?? 0,
            wins: data.gamesWon ?? data.wins ?? 0,
            ...data,
          });
        }
        setAuthLoading(false);
      });

      const histQuery = query(
        collection(db, 'gameHistory'),
        where('uid', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      unsubHistory = onSnapshot(
        histQuery,
        (hSnap) => {
          setGameHistory(hSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        () => {}
      );

      if (rtdb) {
        const presenceRef = ref(rtdb, `presence/${user.uid}`);
        const connectedRef = ref(rtdb, '.info/connected');
        unsubConnected = onValue(connectedRef, (connSnap) => {
          if (connSnap.val() === true) {
            onDisconnect(presenceRef).set({
              online: false,
              lastSeen: rtdbTimestamp(),
            });
            set(presenceRef, {
              online: true,
              lastSeen: rtdbTimestamp(),
            });
          }
        });
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubHistory) unsubHistory();
      if (unsubConnected) unsubConnected();
    };
  }, []);

  // Listen to Online Leaderboard from Firestore
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const q = query(collection(db, 'users'), orderBy('totalScore', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            name: data.username || data.name || 'Người chơi',
            score: data.totalScore ?? data.score ?? 0,
            wins: data.gamesWon ?? data.wins ?? 0,
            ...data,
          };
        });
        setLeaderboard(list);
        setLeaderboardLoading(false);
        setLeaderboardError('');
      },
      (err) => {
        setLeaderboardLoading(false);
        setLeaderboardError(err?.message || 'Không thể tải bảng xếp hạng.');
      }
    );
    return () => unsub();
  }, []);

  // Listen to online presence
  useEffect(() => {
    if (!isFirebaseConfigured || !rtdb) return;
    const presenceAllRef = ref(rtdb, 'presence');
    const unsub = onValue(presenceAllRef, (snap) => {
      setOnlineUsersMap(snap.val() || {});
    });
    return () => unsub();
  }, []);

  const registerWithEmail = useCallback(async (email, password, rawName, avatar) => {
    const cleanEmail = email.trim();
    const cleanName = rawName.trim().replace(/\s+/g, ' ');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Email không đúng định dạng.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Mật khẩu phải có ít nhất 6 ký tự.' };
    }
    if (cleanName.length < 2 || cleanName.length > 24) {
      return { ok: false, error: 'Tên nhân vật phải từ 2 đến 24 ký tự.' };
    }
    if (!isFirebaseConfigured || !auth || !db) {
      return { ok: false, error: 'Chưa cấu hình Firebase. Vui lòng thêm file .env trước!' };
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const nowIso = new Date().toISOString();
      const profile = {
        uid: cred.user.uid,
        username: cleanName,
        email: cleanEmail,
        avatar,
        coins: 1000,
        totalScore: 0,
        xp: 0,
        level: 1,
        gamesPlayed: 0,
        gamesWon: 0,
        badges: ['Người chơi mới'],
        gameScores: { race: 0, banhchung: 0, wordchain: 0, kitchen: 0 },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await setDoc(doc(db, 'users', cred.user.uid), profile);
      setIsLoginModalOpen(false);
      return { ok: true, player: profile };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err) };
    }
  }, []);

  const loginWithEmail = useCallback(async (email, password) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Email không đúng định dạng.' };
    }
    if (!password) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
    }
    if (!isFirebaseConfigured || !auth) {
      return { ok: false, error: 'Chưa cấu hình Firebase.' };
    }

    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      setIsLoginModalOpen(false);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err) };
    }
  }, []);

  const resetPassword = useCallback(async (email) => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Vui lòng nhập email hợp lệ để đặt lại mật khẩu.' };
    }
    if (!isFirebaseConfigured || !auth) {
      return { ok: false, error: 'Chưa cấu hình Firebase.' };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapFirebaseAuthError(err) };
    }
  }, []);

  const logoutPlayer = useCallback(async () => {
    if (isFirebaseConfigured && auth && currentPlayer?.uid && rtdb) {
      try {
        await set(ref(rtdb, `presence/${currentPlayer.uid}`), {
          online: false,
          lastSeen: rtdbTimestamp(),
        });
      } catch {
        // Ignore presence cleanup error
      }
    }
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    setCurrentPlayer(null);
    setGameHistory([]);
  }, [currentPlayer]);

  const updateProfileInfo = useCallback(
    async (newName, newAvatar) => {
      if (!currentPlayer) return { ok: false, error: 'Vui lòng đăng nhập.' };
      const cleanName = newName.trim().replace(/\s+/g, ' ');
      if (cleanName.length < 2 || cleanName.length > 24) {
        return { ok: false, error: 'Tên nhân vật phải từ 2 đến 24 ký tự.' };
      }

      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'users', currentPlayer.uid), {
          username: cleanName,
          avatar: newAvatar,
          updatedAt: new Date().toISOString(),
        });
      }
      return { ok: true };
    },
    [currentPlayer]
  );

  const migrateGuestData = useCallback(async () => {
    if (!currentPlayer || !pendingGuestData || !isFirebaseConfigured || !db) return { ok: false };
    const safeScore = Math.min(600, Math.max(0, Number(pendingGuestData.totalScore || 0)));
    const safeCoins = Math.min(500, Math.max(0, Number(pendingGuestData.coinsEarned || 0)));

    await updateDoc(doc(db, 'users', currentPlayer.uid), {
      coins: (currentPlayer.coins || 0) + safeCoins,
      totalScore: (currentPlayer.totalScore || 0) + safeScore,
      gamesPlayed: (currentPlayer.gamesPlayed || 0) + 1,
      updatedAt: new Date().toISOString(),
    });

    localStorage.removeItem(GUEST_STORAGE_KEY);
    setPendingGuestData(null);
    return { ok: true, coins: safeCoins, score: safeScore };
  }, [currentPlayer, pendingGuestData]);

  const dismissGuestData = useCallback(() => {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    setPendingGuestData(null);
  }, []);

  const claimDailyReward = useCallback(async () => {
    if (!currentPlayer || !isFirebaseConfigured || !db) {
      return { ok: false, error: 'Vui lòng đăng nhập để nhận thưởng hàng ngày.' };
    }
    const today = new Date().toISOString().slice(0, 10);
    if (currentPlayer.lastDailyClaim === today) {
      return { ok: false, error: 'Hôm nay bạn đã điểm danh nhận lì xì rồi!' };
    }
    const nextXp = (currentPlayer.xp || 0) + 30;
    const { level: nextLevel } = getLevelInfo(nextXp);
    await updateDoc(doc(db, 'users', currentPlayer.uid), {
      coins: (currentPlayer.coins || 0) + 150,
      xp: nextXp,
      level: nextLevel,
      lastDailyClaim: today,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true, coins: 150, xp: 30 };
  }, [currentPlayer]);

  const claimDailyQuestReward = useCallback(async () => {
    if (!currentPlayer || !isFirebaseConfigured || !db) {
      return { ok: false, error: 'Vui lòng đăng nhập.' };
    }
    const today = new Date().toISOString().slice(0, 10);
    if (currentPlayer.lastQuestClaim === today) {
      return { ok: false, error: 'Bạn đã nhận thưởng nhiệm vụ hôm nay rồi!' };
    }
    const playedToday = gameHistory.some((m) => (m.createdAt || '').startsWith(today));
    if (!playedToday) {
      return { ok: false, error: 'Hãy hoàn thành ít nhất 1 trận đấu hôm nay để nhận thưởng!' };
    }
    const nextXp = (currentPlayer.xp || 0) + 40;
    const { level: nextLevel } = getLevelInfo(nextXp);
    await updateDoc(doc(db, 'users', currentPlayer.uid), {
      coins: (currentPlayer.coins || 0) + 120,
      xp: nextXp,
      level: nextLevel,
      lastQuestClaim: today,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true, coins: 120, xp: 40 };
  }, [currentPlayer, gameHistory]);

  // Atomic Firestore Transaction for Match Reward & History (prevents duplicate matchId claims)
  const recordMatchResult = useCallback(
    async ({
      matchId,
      gameType,
      coinsEarned = 0,
      scoreEarned = 0,
      xpEarned = 25,
      isWin = false,
      summary = '',
      opponents = [],
      rank = null,
    }) => {
      if (matchId && claimedMatches.has(matchId)) return null;
      if (matchId) {
        setClaimedMatches((prev) => new Set(prev).add(matchId));
      }

      const limits = GAME_MAX_REWARDS[gameType] || { maxScore: 500, maxCoins: 300 };
      const safeCoins = Math.min(limits.maxCoins, Math.max(0, Math.round(coinsEarned)));
      const safeScore = Math.min(limits.maxScore, Math.max(0, Math.round(scoreEarned)));
      const safeXp = Math.min(100, Math.max(10, Math.round(xpEarned)));

      if (!currentPlayer) {
        try {
          const prev = JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY) || '{"coinsEarned":0,"totalScore":0,"matches":0}');
          const next = {
            coinsEarned: prev.coinsEarned + safeCoins,
            totalScore: prev.totalScore + safeScore,
            matches: prev.matches + 1,
          };
          localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
          setPendingGuestData(next);
        } catch {
          // Ignore storage error
        }
        return { guestTrial: true };
      }

      if (!isFirebaseConfigured || !db) return null;

      const finalMatchId = matchId || `match_${Date.now()}`;
      const historyDocId = `${currentPlayer.uid}_${finalMatchId}`;
      const historyRef = doc(db, 'gameHistory', historyDocId);
      const userRef = doc(db, 'users', currentPlayer.uid);

      const rankIndex = leaderboard.findIndex((p) => p.uid === currentPlayer.uid);

      try {
        const txRes = await runTransaction(db, async (tx) => {
          const histSnap = await tx.get(historyRef);
          if (histSnap.exists()) {
            return { duplicate: true };
          }
          const userSnap = await tx.get(userRef);
          if (!userSnap.exists()) return { missing: true };

          const u = userSnap.data();
          const prevLevel = u.level || 1;
          const nextXp = (u.xp || 0) + safeXp;
          const { level: nextLevel } = getLevelInfo(nextXp);
          const leveledUp = nextLevel > prevLevel;
          const levelUpBonus = leveledUp ? 100 * (nextLevel - prevLevel) : 0;

          const nextGameScores = {
            ...(u.gameScores || { race: 0, banhchung: 0, wordchain: 0, kitchen: 0 }),
            [gameType]: ((u.gameScores || {})[gameType] || 0) + safeScore,
          };

          const nowIso = new Date().toISOString();
          const updatedUser = {
            coins: Math.max(0, (u.coins || 0) + safeCoins + levelUpBonus),
            totalScore: Math.max(0, (u.totalScore || 0) + safeScore),
            xp: nextXp,
            level: nextLevel,
            gamesPlayed: (u.gamesPlayed || 0) + 1,
            gamesWon: isWin ? (u.gamesWon || 0) + 1 : u.gamesWon || 0,
            gameScores: nextGameScores,
            updatedAt: nowIso,
          };
          updatedUser.badges = computeEarnedBadges({ ...u, ...updatedUser }, rankIndex);

          tx.set(historyRef, {
            uid: currentPlayer.uid,
            matchId: finalMatchId,
            gameType,
            scoreEarned: safeScore,
            coinsEarned: safeCoins + levelUpBonus,
            isWin: Boolean(isWin),
            summary,
            opponents: Array.isArray(opponents) ? opponents.slice(0, 8) : [],
            rank: rank || null,
            createdAt: nowIso,
          });

          tx.update(userRef, updatedUser);

          return {
            duplicate: false,
            leveledUp,
            nextLevel,
            levelUpBonus,
          };
        });

        return txRes;
      } catch {
        return null;
      }
    },
    [currentPlayer, claimedMatches, leaderboard]
  );

  const onlineCount = Object.values(onlineUsersMap).filter((v) => v?.online).length;

  return (
    <PlayerContext.Provider
      value={{
        currentPlayer,
        gameHistory,
        authLoading,
        leaderboard,
        leaderboardLoading,
        leaderboardError,
        onlineUsersMap,
        onlineCount,
        isLoginModalOpen,
        setIsLoginModalOpen,
        registerWithEmail,
        loginWithEmail,
        resetPassword,
        logoutPlayer,
        updateProfileInfo,
        recordMatchResult,
        pendingGuestData,
        migrateGuestData,
        dismissGuestData,
        claimDailyReward,
        claimDailyQuestReward,
        isFirebaseConfigured,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
