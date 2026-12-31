import React from 'react';
import { Play, PlusCircle, Gamepad2 } from 'lucide-react';
import { audioEngine } from '../utils/audio';
import {
  BoothRoof,
  RaceIllustration,
  BanhChungIllustration,
  WordChainIllustration,
  KitchenIllustration,
} from '../components/BoothIllustrations';

const GAMES = [
  {
    id: 'race',
    boothLabel: 'GIAN HÀNG 01',
    title: 'Đại Chiến Đường Đua Ngày Tết',
    desc: 'Điều khiển nhân vật vượt chướng ngại vật (bánh chưng, chậu hoa, cây quất, hộp quà), ăn lì xì tăng tốc và khiên bảo vệ.',
    tags: ['Chơi đơn', 'Multiplayer', 'Cảm ứng & Bàn phím'],
    Illustration: RaceIllustration,
  },
  {
    id: 'banhchung',
    boothLabel: 'GIAN HÀNG 02',
    title: 'Thử Thách Gói Bánh Chưng',
    desc: 'Kéo thả hoặc chạm theo đúng 7 bước gói bánh chưng truyền thống để đạt điểm tốc độ & độ chính xác cao nhất.',
    tags: ['3 Cấp độ', 'Kéo thả / Chạm', 'Multiplayer'],
    Illustration: BanhChungIllustration,
  },
  {
    id: 'wordchain',
    boothLabel: 'GIAN HÀNG 03',
    title: 'Nối Từ Siêu Tốc',
    desc: 'Đấu trường ngôn ngữ tiếng Việt chuẩn dấu, đối kháng cùng AI hoặc bạn bè theo thời gian thực.',
    tags: ['Từ điển Việt', 'Chơi nhóm / 1vs1', 'Multiplayer'],
    Illustration: WordChainIllustration,
  },
  {
    id: 'kitchen',
    boothLabel: 'GIAN HÀNG 04',
    title: 'Tết Kitchen Battle 3D',
    desc: 'Vào bếp 3D cùng đồng đội chế biến 6 món Tết cổ truyền: thái, nấu nồi/chảo, xếp đĩa và giao đơn đúng hạn!',
    tags: ['3D Co-op', '2–4 Người', 'Solo 2 Đầu Bếp'],
    Illustration: KitchenIllustration,
  },
];

export default function GamesHubPage({ onSelectGame, onCreateRoomForGame }) {
  return (
    <div className="container page-transition" style={{ padding: '32px 20px 64px' }}>
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 16px', borderRadius: '999px', background: 'rgba(245, 197, 66, 0.16)', border: '1px solid rgba(245, 197, 66, 0.45)', color: '#ffe270', fontSize: '0.86rem', fontWeight: 700, marginBottom: '12px' }}>
          <Gamepad2 size={16} /> Khu Trò Chơi Hội Xuân
        </div>
        <h1 className="font-display text-gold-gradient" style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>
          Chọn Gian Hàng Trò Chơi
        </h1>
        <p style={{ color: '#fde68a', maxWidth: '620px', margin: '8px auto 0' }}>
          Chơi đơn luyện tay ngay lập tức hoặc Tạo Phòng để rủ bạn bè cùng thi đấu trực tuyến!
        </p>
      </div>

      <div className="grid-2">
        {GAMES.map((g) => {
          const Illustration = g.Illustration;
          return (
            <div
              key={g.id}
              className="tet-card tet-booth-3d"
              style={{
                padding: '18px 18px 22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '16px',
                textAlign: 'center',
              }}
            >
              <div>
                <BoothRoof title={g.boothLabel} />
                <div style={{ marginBottom: '14px' }}>
                  <Illustration />
                </div>
                <h2 className="font-display" style={{ fontSize: '1.3rem', color: '#ffe270', marginBottom: '8px' }}>
                  {g.title}
                </h2>
                <p style={{ color: '#fde68a', fontSize: '0.9rem', lineHeight: 1.55, marginBottom: '12px' }}>
                  {g.desc}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px' }}>
                  {g.tags.map((t) => (
                    <span
                      key={t}
                      style={{
                        fontSize: '0.73rem',
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: 'rgba(245, 197, 66, 0.14)',
                        border: '1px solid rgba(245, 197, 66, 0.3)',
                        color: '#ffe270',
                      }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    onSelectGame(g.id);
                  }}
                  className="btn-tet btn-gold"
                  style={{ flex: 1, padding: '10px 14px' }}
                >
                  <Play size={16} /> Chơi Đơn
                </button>
                <button
                  onClick={() => {
                    audioEngine.playClick();
                    onCreateRoomForGame(g.id);
                  }}
                  className="btn-tet btn-red"
                  style={{ flex: 1, padding: '10px 14px' }}
                >
                  <PlusCircle size={16} /> Tạo Phòng
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
