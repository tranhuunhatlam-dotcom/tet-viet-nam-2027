// Cloud Functions (Firebase Blaze) - Xác thực kết quả trận đấu, cộng thưởng, cấp độ và huy hiệu phía server
// Triển khai khi dự án nâng cấp lên gói Firebase Blaze: firebase deploy --only functions

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const MAX_REWARDS = {
  race: { maxScore: 500, maxCoins: 300 },
  banhchung: { maxScore: 500, maxCoins: 300 },
  wordchain: { maxScore: 600, maxCoins: 350 },
};

function calcLevel(totalXp) {
  let level = 1;
  let rem = Math.max(0, totalXp);
  let need = 100;
  while (rem >= need && level < 99) {
    rem -= need;
    level += 1;
    need = 100 + (level - 1) * 50;
  }
  return level;
}

exports.submitMatchResult = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Bạn cần đăng nhập để ghi nhận kết quả.');
  }

  const uid = request.auth.uid;
  const { matchId, gameType, scoreEarned = 0, coinsEarned = 0, isWin = false, summary = '' } = request.data || {};
  if (!matchId || !MAX_REWARDS[gameType]) {
    throw new HttpsError('invalid-argument', 'Dữ liệu trận đấu không hợp lệ.');
  }

  const limits = MAX_REWARDS[gameType];
  const safeScore = Math.min(limits.maxScore, Math.max(0, Math.round(scoreEarned)));
  const safeCoins = Math.min(limits.maxCoins, Math.max(0, Math.round(coinsEarned)));
  const safeXp = isWin ? 45 : 25;

  const histRef = db.collection('gameHistory').doc(`${uid}_${matchId}`);
  const userRef = db.collection('users').doc(uid);

  return db.runTransaction(async (tx) => {
    const histSnap = await tx.get(histRef);
    if (histSnap.exists) {
      throw new HttpsError('already-exists', 'Trận đấu này đã được ghi nhận.');
    }
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'Không tìm thấy hồ sơ người chơi.');
    }

    const u = userSnap.data();
    const nextXp = (u.xp || 0) + safeXp;
    const nextLevel = calcLevel(nextXp);
    const levelBonus = nextLevel > (u.level || 1) ? 100 * (nextLevel - (u.level || 1)) : 0;

    const nowIso = new Date().toISOString();
    tx.set(histRef, {
      uid,
      matchId,
      gameType,
      scoreEarned: safeScore,
      coinsEarned: safeCoins + levelBonus,
      isWin: Boolean(isWin),
      summary,
      createdAt: nowIso,
    });

    tx.update(userRef, {
      coins: (u.coins || 0) + safeCoins + levelBonus,
      totalScore: (u.totalScore || 0) + safeScore,
      xp: nextXp,
      level: nextLevel,
      gamesPlayed: (u.gamesPlayed || 0) + 1,
      gamesWon: isWin ? (u.gamesWon || 0) + 1 : u.gamesWon || 0,
      [`gameScores.${gameType}`]: ((u.gameScores || {})[gameType] || 0) + safeScore,
      updatedAt: nowIso,
    });

    return { ok: true, nextLevel, levelBonus };
  });
});
