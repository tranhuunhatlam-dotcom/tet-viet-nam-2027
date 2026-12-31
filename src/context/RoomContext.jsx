import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  ref,
  set,
  get,
  update,
  push,
  onValue,
  onDisconnect,
  remove,
} from 'firebase/database';
import { rtdb, isFirebaseConfigured } from '../firebase/config';
import { usePlayer } from './PlayerContext';
import { generateMatchSeed, pickRandomMatchMaps } from '../games/fall/core/randomMapManager';
import { createOrderManager, MATCH_DURATION_SEC } from '../games/kitchen/kitchenOrders';

const RoomContext = createContext(null);

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function RoomProvider({ children }) {
  const { currentPlayer } = usePlayer();
  const [publicRooms, setPublicRooms] = useState([]);
  const [activeRoomCode, setActiveRoomCode] = useState(() => {
    try {
      return sessionStorage.getItem('tet2027_active_room') || null;
    } catch {
      return null;
    }
  });
  const [roomData, setRoomData] = useState(null);
  const [roomEvent, setRoomEvent] = useState(null);
  const prevPlayersRef = useRef({});

  // Listen to public rooms list (never expose private rooms)
  useEffect(() => {
    if (!isFirebaseConfigured || !rtdb) return;
    const roomsRef = ref(rtdb, 'rooms');
    const unsub = onValue(
      roomsRef,
      (snap) => {
        const val = snap.val() || {};
        const list = Object.entries(val)
          .map(([code, data]) => ({ code, ...data }))
          .filter((r) => !r.isPrivate && r.status !== 'FINISHED')
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPublicRooms(list);
      },
      () => { }
    );
    return () => unsub();
  }, []);

  // Listen to active room changes + handle disconnect/reconnect + join/leave alerts
  useEffect(() => {
    if (!activeRoomCode) {
      sessionStorage.removeItem('tet2027_active_room');
      prevPlayersRef.current = {};
      return;
    }
    sessionStorage.setItem('tet2027_active_room', activeRoomCode);

    if (!isFirebaseConfigured || !rtdb) return;

    const roomRef = ref(rtdb, `rooms/${activeRoomCode}`);
    const unsub = onValue(roomRef, (snap) => {
      if (!snap.exists()) {
        setRoomData(null);
        setActiveRoomCode(null);
        prevPlayersRef.current = {};
        return;
      }
      const nextData = { code: activeRoomCode, ...snap.val() };
      const nextPlayers = nextData.players || {};
      const prevPlayers = prevPlayersRef.current;

      if (Object.keys(prevPlayers).length > 0) {
        Object.keys(nextPlayers).forEach((uid) => {
          if (!prevPlayers[uid] && uid !== currentPlayer?.uid) {
            setRoomEvent({ type: 'join', name: nextPlayers[uid].name, id: Date.now() });
          }
        });
        Object.keys(prevPlayers).forEach((uid) => {
          if (!nextPlayers[uid] && uid !== currentPlayer?.uid) {
            setRoomEvent({ type: 'leave', name: prevPlayers[uid].name, id: Date.now() });
          }
        });
      }

      prevPlayersRef.current = nextPlayers;
      setRoomData(nextData);
    });

    if (currentPlayer?.uid) {
      const playerInRoomRef = ref(rtdb, `rooms/${activeRoomCode}/players/${currentPlayer.uid}`);
      get(playerInRoomRef).then((pSnap) => {
        if (pSnap.exists()) {
          update(playerInRoomRef, { online: true });
          onDisconnect(playerInRoomRef).update({ online: false });
        }
      });
    }

    return () => unsub();
  }, [activeRoomCode, currentPlayer?.uid]);

  const sendSystemChat = useCallback(async (code, text) => {
    if (!rtdb) return;
    const chatRef = ref(rtdb, `rooms/${code}/chat`);
    await push(chatRef, {
      senderId: 'system',
      senderName: 'Hệ thống',
      text,
      isSystem: true,
      createdAt: Date.now(),
    });
  }, []);

  const createRoom = useCallback(
    async ({ gameType, maxPlayers = 4, isPrivate = false, waitSeconds = 120, level = 'normal', wordMode = 'group' }) => {
      if (!isFirebaseConfigured || !rtdb) {
        return { ok: false, error: 'Chức năng tạo phòng Online cần cấu hình Firebase!' };
      }
      if (!currentPlayer) {
        return { ok: false, error: 'Vui lòng đăng nhập tài khoản trước khi tạo phòng.' };
      }

      // Collision-free 6-character room code generation
      let code = generateRoomCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const checkSnap = await get(ref(rtdb, `rooms/${code}`));
        if (!checkSnap.exists()) break;
        code = generateRoomCode();
      }

      const matchId = `${code}_${Date.now()}`;
      const roomPayload = {
        code,
        matchId,
        gameType,
        maxPlayers: Number(maxPlayers),
        isPrivate: Boolean(isPrivate),
        waitSeconds: Number(waitSeconds),
        level,
        wordMode,
        hostId: currentPlayer.uid,
        hostName: currentPlayer.username || currentPlayer.name,
        status: 'WAITING', // WAITING | PLAYING | FINISHED
        createdAt: Date.now(),
        players: {
          [currentPlayer.uid]: {
            uid: currentPlayer.uid,
            name: currentPlayer.username || currentPlayer.name,
            avatar: currentPlayer.avatar,
            ready: true,
            online: true,
            progress: 0,
            score: 0,
            finished: false,
            joinedAt: Date.now(),
          },
        },
      };

      await set(ref(rtdb, `rooms/${code}`), roomPayload);
      await sendSystemChat(
        code,
        `🏮 ${currentPlayer.username || currentPlayer.name} đã mở phòng ${code}. Mời bạn bè tham gia!`
      );
      setActiveRoomCode(code);
      return { ok: true, code };
    },
    [currentPlayer, sendSystemChat]
  );

  const joinRoom = useCallback(
    async (rawCode) => {
      if (!isFirebaseConfigured || !rtdb) {
        return { ok: false, error: 'Chức năng tham gia phòng cần cấu hình Firebase!' };
      }
      if (!currentPlayer) {
        return { ok: false, error: 'Vui lòng đăng nhập trước khi vào phòng.' };
      }

      const code = rawCode.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) {
        return { ok: false, error: 'Mã phòng hợp lệ phải gồm đúng 6 ký tự chữ và số.' };
      }

      const roomRef = ref(rtdb, `rooms/${code}`);
      const snap = await get(roomRef);
      if (!snap.exists()) {
        return { ok: false, error: `Không tìm thấy phòng "${code}".` };
      }

      const data = snap.val();
      const existingPlayers = data.players || {};
      const isAlreadyMember = Boolean(existingPlayers[currentPlayer.uid]);

      if (!isAlreadyMember) {
        if (data.status === 'PLAYING' || data.status === 'playing') {
          return { ok: false, error: 'Phòng này đã bắt đầu trận đấu, không thể tham gia!' };
        }
        if (data.status === 'FINISHED') {
          return { ok: false, error: 'Phòng này đã kết thúc.' };
        }
        if (Object.keys(existingPlayers).length >= (data.maxPlayers || 8)) {
          return { ok: false, error: 'Phòng đã đủ số người tối đa!' };
        }

        await set(ref(rtdb, `rooms/${code}/players/${currentPlayer.uid}`), {
          uid: currentPlayer.uid,
          name: currentPlayer.username || currentPlayer.name,
          avatar: currentPlayer.avatar,
          ready: false,
          online: true,
          progress: 0,
          score: 0,
          finished: false,
          joinedAt: Date.now(),
        });
        await sendSystemChat(code, `🎉 ${currentPlayer.username || currentPlayer.name} đã tham gia phòng!`);
      } else {
        // Reconnect without duplicating player entry
        await update(ref(rtdb, `rooms/${code}/players/${currentPlayer.uid}`), {
          online: true,
          name: currentPlayer.username || currentPlayer.name,
          avatar: currentPlayer.avatar,
        });
      }

      setActiveRoomCode(code);
      return { ok: true, code };
    },
    [currentPlayer, sendSystemChat]
  );

  const leaveRoom = useCallback(async () => {
    if (!activeRoomCode || !rtdb || !currentPlayer) {
      setActiveRoomCode(null);
      setRoomData(null);
      return;
    }

    const code = activeRoomCode;
    const roomRef = ref(rtdb, `rooms/${code}`);
    const snap = await get(roomRef);

    if (snap.exists()) {
      const data = snap.val();
      const players = { ...(data.players || {}) };
      delete players[currentPlayer.uid];

      const remainingIds = Object.keys(players);
      if (remainingIds.length === 0) {
        // Automatically clean up empty room
        await remove(roomRef);
      } else {
        await remove(ref(rtdb, `rooms/${code}/players/${currentPlayer.uid}`));
        if (data.hostId === currentPlayer.uid) {
          const nextHostId = remainingIds[0];
          await update(roomRef, {
            hostId: nextHostId,
            hostName: players[nextHostId].name,
          });
          await update(ref(rtdb, `rooms/${code}/players/${nextHostId}`), { ready: true });
          await sendSystemChat(code, `👑 Quyền chủ phòng đã chuyển cho ${players[nextHostId].name}.`);
        }
        await sendSystemChat(code, `👋 ${currentPlayer.username || currentPlayer.name} đã rời phòng.`);
      }
    }

    setActiveRoomCode(null);
    setRoomData(null);
  }, [activeRoomCode, currentPlayer, sendSystemChat]);

  const toggleReady = useCallback(async () => {
    if (!activeRoomCode || !rtdb || !currentPlayer || !roomData) return;
    const me = roomData.players?.[currentPlayer.uid];
    if (!me) return;
    await update(ref(rtdb, `rooms/${activeRoomCode}/players/${currentPlayer.uid}`), {
      ready: !me.ready,
    });
  }, [activeRoomCode, currentPlayer, roomData]);

  const sendChatMessage = useCallback(
    async (text) => {
      if (!activeRoomCode || !rtdb || !currentPlayer) return;
      const clean = text.trim();
      if (!clean) return;
      await push(ref(rtdb, `rooms/${activeRoomCode}/chat`), {
        senderId: currentPlayer.uid,
        senderName: currentPlayer.username || currentPlayer.name,
        senderAvatar: currentPlayer.avatar,
        text: clean,
        createdAt: Date.now(),
      });
    },
    [activeRoomCode, currentPlayer]
  );

  const startRoomMatch = useCallback(
    async (initialGameState = {}) => {
      if (!activeRoomCode || !rtdb || !roomData || !currentPlayer) return { ok: false };
      if (roomData.hostId !== currentPlayer.uid) {
        return { ok: false, error: 'Chỉ chủ phòng mới có quyền bắt đầu trận đấu!' };
      }

      const resetPlayers = {};
      const playerIds = Object.keys(roomData.players || {});
      Object.entries(roomData.players || {}).forEach(([uid, p]) => {
        resetPlayers[uid] = {
          ...p,
          lane: 1,
          action: 'run',
          progress: 0,
          score: 0,
          mistakes: 0,
          currentStep: 0,
          eliminated: false,
          finished: false,
          finishTime: null,
        };
      });

      let mergedGameState;
      if (roomData.gameType === 'wordchain') {
        mergedGameState = {
          currentWord: 'Hoa mai',
          usedWords: ['hoa mai'],
          turnIndex: 0,
          turnUid: playerIds[0] || currentPlayer.uid,
          turnStartedAt: Date.now(),
          round: 1,
          ended: false,
          ...initialGameState,
        };
      } else if (roomData.gameType === 'race') {
        const matchSeed = initialGameState.seed || generateMatchSeed();
        const matchOrder = initialGameState.mapOrder || pickRandomMatchMaps(matchSeed);
        mergedGameState = {
          startedAt: Date.now(),
          round: 1,
          roundStartedAt: Date.now(),
          seed: matchSeed,
          mapOrder: matchOrder,
          ...initialGameState,
        };
      } else if (roomData.gameType === 'kitchen') {
        const matchSeed = initialGameState.seed || generateMatchSeed();
        const orderMgr = createOrderManager({ seed: matchSeed });
        mergedGameState = {
          startedAt: Date.now(),
          round: 1,
          roundStartedAt: Date.now(),
          durationSec: MATCH_DURATION_SEC,
          seed: matchSeed,
          stations: {},
          ordersState: orderMgr.serializeState(0),
          ...initialGameState,
        };
      } else {
        mergedGameState = {
          startedAt: Date.now(),
          round: 1,
          roundStartedAt: Date.now(),
          ...initialGameState,
        };
      }

      await update(ref(rtdb, `rooms/${activeRoomCode}`), {
        status: 'PLAYING',
        matchId: `${activeRoomCode}_${Date.now()}`,
        startedAt: Date.now(),
        players: resetPlayers,
        gameState: mergedGameState,
      });
      return { ok: true };
    },
    [activeRoomCode, roomData, currentPlayer]
  );

  const resetRoomToLobby = useCallback(async () => {
    if (!activeRoomCode || !rtdb || !roomData) return;
    const resetPlayers = {};
    Object.entries(roomData.players || {}).forEach(([uid, p]) => {
      resetPlayers[uid] = {
        ...p,
        ready: uid === roomData.hostId,
        progress: 0,
        score: 0,
        finished: false,
        finishTime: null,
      };
    });
    await update(ref(rtdb, `rooms/${activeRoomCode}`), {
      status: 'WAITING',
      players: resetPlayers,
      gameState: null,
    });
  }, [activeRoomCode, roomData]);

  return (
    <RoomContext.Provider
      value={{
        publicRooms,
        activeRoomCode,
        roomData: activeRoomCode ? roomData : null,
        roomEvent,
        createRoom,
        joinRoom,
        leaveRoom,
        toggleReady,
        sendChatMessage,
        startRoomMatch,
        resetRoomToLobby,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used inside PlayerProvider/RoomProvider');
  return ctx;
}
