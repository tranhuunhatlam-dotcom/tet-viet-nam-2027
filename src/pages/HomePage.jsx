import React, { useState, useEffect } from 'react';
import { Sparkles, Users, Trophy, Play, PlusCircle, MessageSquareHeart, ArrowRight } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useRoom } from '../context/RoomContext';
import { triggerFireworksBurst } from '../utils/effects';
import { audioEngine } from '../utils/audio';
import {
  BoothRoof,
  RaceIllustration,
  BanhChungIllustration,
  WordChainIllustration,
  KitchenIllustration,
} from '../components/BoothIllustrations';

const TET_2027_TARGET = new Date('2027-02-06T00:00:00+07:00').getTime();

function getTimeLeft() {
  const diff = Math.max(0, TET_2027_TARGET - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

const BOOTHS = [
  {
    id: 'race',
    boothLabel: 'GIAN HÀNG 01',
    title: 'Đường Đua Vượt Chướng Ngại Vật Ngày Tết',
    desc: 'Vượt bánh chưng, chậu hoa, cây quất & thu thập lì xì tăng tốc cùng bạn bè trên đường phố xuân!',
    Illustration: RaceIllustration,
  },
  {
    id: 'banhchung',
    boothLabel: 'GIAN HÀNG 02',
    title: 'Đại Chiến Gói Bánh Chưng',
    desc: 'Thi tài gói bánh chưng 7 bước chuẩn vị truyền thống nhanh và chính xác nhất.',
    Illustration: BanhChungIllustration,
  },
  {
    id: 'wordchain',
    boothLabel: 'GIAN HÀNG 03',
    title: 'Nối Từ Siêu Tốc',
    desc: 'Đấu trường ngôn ngữ tiếng Việt gay cấn, nối chữ chuẩn xác trước khi đồng hồ đếm ngược về 0!',
    Illustration: WordChainIllustration,
  },
  {
    id: 'kitchen',
    boothLabel: 'GIAN HÀNG 04',
    title: 'Tết Kitchen Battle 3D',
    desc: 'Phối hợp 2–4 đầu bếp chế biến 6 món Tết cổ truyền trong căn bếp 3D sống động trước khi hết giờ!',
    Illustration: KitchenIllustration,
  },
];

const TET_WISHES = [
  'Xuân Đinh Mùi 2027 – An Khang Thịnh Vượng, Vạn Sự Như Ý, Tỷ Sự Như Mơ!',
  'Chúc mừng năm mới! Tiền vào như nước, phúc lộc đầy nhà, gia đình sum vầy!',
  'Tân Xuân rộn ràng – Sức khỏe dồi dào, công danh rạng rỡ, bình an cả năm!',
];

export default function HomePage({ onNavigate, onSelectGame, onCreateRoomForGame, onNotify }) {
  const { currentPlayer, leaderboard, onlineCount, setIsLoginModalOpen } = usePlayer();
  const { publicRooms } = useRoom();
  const [countdown, setCountdown] = useState(getTimeLeft);
  const [wishIdx, setWishIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCountdown(getTimeLeft()), 1000);
    return () => clearInterval(t);
  }, []);

  const getPlayersInGame = (gameId) => {
    return publicRooms
      .filter((r) => r.gameType === gameId)
      .reduce((sum, r) => sum + Object.keys(r.players || {}).length, 0);
  };

  const handleJoinSpring = () => {
    audioEngine.playClick();
    if (!currentPlayer) {
      setIsLoginModalOpen(true);
    } else {
      onNavigate('games');
    }
  };

  const handleFireworks = () => {
    triggerFireworksBurst();
    setWishIdx((i) => (i + 1) % TET_WISHES.length);
    onNotify?.('🎆 Chúc Mừng Năm Mới 2027 – Khai Xuân Rực Rỡ!', 'win');
  };

  return (
    <div className="container page-transition" style={{ padding: '26px 20px 64px' }}>
      {/* Hero Section */}
      <section
        className="tet-card"
        style={{
          padding: 'clamp(28px, 5vw, 52px) clamp(18px, 4vw, 38px)',
          textAlign: 'center',
          marginBottom: '32px',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 16px',
            borderRadius: '999px',
            background: 'rgba(245, 197, 66, 0.16)',
            border: '1px solid rgba(245, 197, 66, 0.5)',
            color: '#ffe270',
            fontSize: '0.86rem',
            fontWeight: 700,
            marginBottom: '14px',
          }}
        >
          🌸 XUÂN ĐINH MÙI 2027 • HỘI CHỢ TẾT 3D TRỰC TUYẾN 🌼
        </div>

        <h1 className="font-display text-gold-gradient" style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', lineHeight: 1.18, fontWeight: 800, marginBottom: '12px' }}>
          CHÚC MỪNG NĂM MỚI 2027
          <br />
          HỘI XUÂN MAY MẮN
        </h1>

        <p className="font-display" style={{ maxWidth: '700px', margin: '0 auto 24px', color: '#fde68a', fontSize: 'clamp(1rem, 2.2vw, 1.2rem)', fontStyle: 'italic' }}>
          “{TET_WISHES[wishIdx]}”
        </p>

        {/* Countdown */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(64px, 104px))',
            justifyContent: 'center',
            gap: '10px',
            marginBottom: '28px',
          }}
        >
          {[
            { label: 'Ngày', val: countdown.days },
            { label: 'Giờ', val: countdown.hours },
            { label: 'Phút', val: countdown.minutes },
            { label: 'Giây', val: countdown.seconds },
          ].map((c) => (
            <div
              key={c.label}
              style={{
                background: 'linear-gradient(180deg, rgba(184, 17, 26, 0.78), rgba(74, 4, 12, 0.92))',
                border: '1.5px solid rgba(245, 197, 66, 0.55)',
                borderRadius: '14px',
                padding: '10px 6px',
              }}
            >
              <div className="font-display text-gold-gradient" style={{ fontSize: 'clamp(1.4rem, 3.5vw, 2.1rem)', fontWeight: 800 }}>
                {String(c.val).padStart(2, '0')}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#fde68a', fontWeight: 600 }}>{c.label}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px' }}>
          <button onClick={handleJoinSpring} className="btn-tet btn-gold animate-pulse-glow" style={{ padding: '14px 28px', fontSize: '1.02rem' }}>
            <Sparkles size={19} /> THAM GIA HỘI XUÂN
          </button>
          <button onClick={handleFireworks} className="btn-tet btn-red" style={{ padding: '14px 24px', fontSize: '0.98rem' }}>
            🎆 Bắn Pháo Hoa Chúc Tết
          </button>
        </div>
      </section>

      {/* 3D Festival Booths */}
      <section style={{ marginBottom: '36px' }}>
        <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.85rem', marginBottom: '20px', textAlign: 'center' }}>
          🎪 Khu Gian Hàng Trò Chơi Hội Chợ Tết
        </h2>
        <div className="grid-2">
          {BOOTHS.map((booth) => {
            const activeCount = getPlayersInGame(booth.id);
            const Illustration = booth.Illustration;
            return (
              <div
                key={booth.id}
                className="tet-card tet-booth-3d"
                style={{
                  padding: '18px 18px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  textAlign: 'center',
                }}
              >
                <div>
                  <BoothRoof title={booth.boothLabel} />
                  <div style={{ position: 'relative', marginBottom: '14px' }}>
                    <Illustration />
                    {activeCount > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: 'rgba(20, 83, 45, 0.9)',
                          border: '1px solid #86efac',
                          color: '#86efac',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                        }}
                      >
                        ● {activeCount} đang chơi
                      </span>
                    )}
                  </div>
                  <h3 className="font-display" style={{ fontSize: '1.25rem', color: '#ffe270', marginBottom: '8px' }}>
                    {booth.title}
                  </h3>
                  <p style={{ color: '#fde68a', fontSize: '0.88rem', lineHeight: 1.55 }}>{booth.desc}</p>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => {
                      audioEngine.playClick();
                      onSelectGame(booth.id);
                    }}
                    className="btn-tet btn-gold"
                    style={{ flex: 1, padding: '10px 12px', fontSize: '0.85rem' }}
                  >
                    <Play size={15} /> CHƠI NGAY
                  </button>
                  <button
                    onClick={() => {
                      audioEngine.playClick();
                      onCreateRoomForGame(booth.id);
                    }}
                    className="btn-tet btn-outline-gold"
                    style={{ flex: 1, padding: '10px 12px', fontSize: '0.85rem' }}
                  >
                    <PlusCircle size={15} /> TẠO PHÒNG
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Khu vực Phòng Chơi Online & Bảng Xếp Hạng */}
      <section className="grid-2" style={{ marginBottom: '28px' }}>
        <div className="tet-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h2 className="font-display" style={{ fontSize: '1.35rem', color: '#ffe270', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Users size={21} /> Khu Vực Phòng Chơi Online
              </h2>
              <span style={{ fontSize: '0.8rem', padding: '4px 10px', borderRadius: '999px', background: 'rgba(34,197,94,0.18)', color: '#86efac', fontWeight: 700 }}>
                {publicRooms.length} phòng mở
              </span>
            </div>
            <p style={{ color: '#fde68a', fontSize: '0.92rem', marginBottom: '12px' }}>
              Tạo phòng riêng mời bạn bè bằng mã phòng 6 ký tự hoặc tham gia ngay các phòng công khai đang chờ!
            </p>
            <div style={{ fontSize: '0.86rem', color: '#fff8eb', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <span>👥 Trực tuyến: <strong style={{ color: '#86efac' }}>{onlineCount}</strong></span>
              <span>🏮 Người chơi đã ghi danh: <strong style={{ color: '#ffe270' }}>{leaderboard.length}</strong></span>
            </div>
          </div>
          <div>
            <button
              onClick={() => {
                audioEngine.playClick();
                onNavigate('rooms');
              }}
              className="btn-tet btn-gold"
              style={{ padding: '10px 20px', fontSize: '0.9rem' }}
            >
              Vào Sảnh Phòng Chơi <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div className="tet-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h2 className="font-display" style={{ fontSize: '1.35rem', color: '#ffe270', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Trophy size={21} /> Khu Vực Bảng Xếp Hạng
              </h2>
              <span style={{ fontSize: '0.8rem', color: '#fde68a' }}>TOP 3 Tài Lộc</span>
            </div>
            {leaderboard.length === 0 ? (
              <p style={{ color: '#fde68a', fontSize: '0.9rem' }}>
                Chưa có cao thủ nào ghi danh. Hãy là người đầu tiên chinh phục Bảng Vàng Online!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {leaderboard.slice(0, 3).map((p, idx) => (
                  <div
                    key={p.uid}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: 'rgba(42,4,8,0.6)',
                    }}
                  >
                    <span style={{ color: '#fff8eb', fontWeight: 600 }}>
                      {['🥇', '🥈', '🥉'][idx]} {p.avatar} {p.name}
                    </span>
                    <strong style={{ color: '#f5c542' }}>{p.score.toLocaleString('vi-VN')} điểm</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <button
              onClick={() => {
                audioEngine.playClick();
                onNavigate('leaderboard');
              }}
              className="btn-tet btn-outline-gold"
              style={{ padding: '10px 20px', fontSize: '0.9rem' }}
            >
              Xem Bảng Xếp Hạng Đầy Đủ <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Lời Chúc Tết */}
      <section className="tet-card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <MessageSquareHeart size={24} color="#f5c542" />
          <div>
            <div style={{ fontWeight: 700, color: '#ffe270' }}>Lời Chúc Đầu Xuân Đinh Mùi 2027</div>
            <div style={{ fontSize: '0.9rem', color: '#fde68a' }}>
              Chúc bạn và gia đình một năm mới bình an, hạnh phúc, vạn sự như ý!
            </div>
          </div>
        </div>
        <button onClick={handleFireworks} className="btn-tet btn-red" style={{ padding: '9px 18px', fontSize: '0.86rem' }}>
          Đổi Câu Chúc & Bắn Pháo Hoa 🎆
        </button>
      </section>
    </div>
  );
}
