import React from 'react';

export function BoothRoof({ title }) {
  return (
    <div style={{ position: 'relative', marginBottom: '12px' }}>
      <svg
        viewBox="0 0 360 54"
        style={{ width: '100%', height: 'auto', display: 'block', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="roofRed" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          <linearGradient id="roofGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#c48b14" />
            <stop offset="50%" stopColor="#ffe270" />
            <stop offset="100%" stopColor="#c48b14" />
          </linearGradient>
        </defs>
        {/* Curved traditional roof */}
        <path
          d="M 10 42 Q 35 12 80 10 L 280 10 Q 325 12 350 42 L 336 48 Q 180 42 24 48 Z"
          fill="url(#roofRed)"
          stroke="url(#roofGold)"
          strokeWidth="2.5"
        />
        {/* Roof ridge */}
        <path d="M 75 10 L 285 10" stroke="url(#roofGold)" strokeWidth="4" strokeLinecap="round" />
        {/* Roof tile ribs */}
        {[70, 110, 150, 180, 210, 250, 290].map((x) => (
          <line key={x} x1={x} y1="12" x2={x + (x - 180) * 0.12} y2="43" stroke="#fca5a5" strokeWidth="1.2" opacity="0.45" />
        ))}
        {/* Hanging mini lanterns */}
        <circle cx="38" cy="48" r="6" fill="#f5c542" />
        <circle cx="322" cy="48" r="6" fill="#f5c542" />
      </svg>
      <div
        style={{
          marginTop: '-12px',
          display: 'inline-block',
          padding: '4px 16px',
          borderRadius: '999px',
          background: 'linear-gradient(135deg, #ffe270, #f5c542)',
          color: '#4a040c',
          fontWeight: 800,
          fontSize: '0.76rem',
          letterSpacing: '0.6px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
        }}
      >
        {title}
      </div>
    </div>
  );
}

export function RaceIllustration() {
  return (
    <svg viewBox="0 0 320 170" style={{ width: '100%', height: '165px', borderRadius: '14px', display: 'block' }} role="img" aria-label="Minh họa Đường Đua Ngày Tết">
      <defs>
        <linearGradient id="skyRace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a0916" />
          <stop offset="100%" stopColor="#380208" />
        </linearGradient>
        <linearGradient id="roadGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5c141c" />
          <stop offset="100%" stopColor="#2c0509" />
        </linearGradient>
      </defs>
      <rect width="320" height="170" rx="14" fill="url(#skyRace)" />
      {/* Fireworks */}
      <circle cx="52" cy="34" r="14" fill="none" stroke="#fde047" strokeWidth="1.5" strokeDasharray="3 3" />
      <circle cx="268" cy="30" r="16" fill="none" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="3 3" />
      {/* Perspective Road */}
      <polygon points="110,58 210,58 300,170 20,170" fill="url(#roadGrad)" stroke="#f5c542" strokeWidth="2" />
      <line x1="160" y1="58" x2="160" y2="170" stroke="#fde047" strokeWidth="2" strokeDasharray="8 6" opacity="0.7" />
      {/* Gate */}
      <rect x="112" y="34" width="96" height="12" rx="4" fill="#d91b24" stroke="#f5c542" strokeWidth="1.5" />
      <text x="160" y="43" textAnchor="middle" fill="#ffe270" fontSize="7" fontWeight="bold">XUÂN 2027</text>
      {/* Obstacles & Powerups */}
      <rect x="92" y="96" width="22" height="22" rx="4" fill="#4d7c0f" stroke="#bef264" strokeWidth="1.5" />
      <rect x="208" y="88" width="18" height="24" rx="3" fill="#dc2626" stroke="#fde047" strokeWidth="1.5" />
      <circle cx="160" cy="134" r="18" fill="rgba(245,197,66,0.22)" stroke="#f5c542" strokeWidth="2" />
      <text x="160" y="142" textAnchor="middle" fontSize="22">🐐</text>
    </svg>
  );
}

export function BanhChungIllustration() {
  return (
    <svg viewBox="0 0 320 170" style={{ width: '100%', height: '165px', borderRadius: '14px', display: 'block' }} role="img" aria-label="Minh họa Đại Chiến Gói Bánh Chưng">
      <defs>
        <linearGradient id="kitchenBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b0f1a" />
          <stop offset="100%" stopColor="#3b040a" />
        </linearGradient>
      </defs>
      <rect width="320" height="170" rx="14" fill="url(#kitchenBg)" />
      {/* Bamboo tray */}
      <ellipse cx="160" cy="108" rx="115" ry="44" fill="#d97706" stroke="#fde68a" strokeWidth="2.5" />
      <ellipse cx="160" cy="108" rx="102" ry="36" fill="#92400e" />
      {/* Banana leaf base */}
      <rect x="115" y="72" width="90" height="72" rx="10" fill="#15803d" stroke="#86efac" strokeWidth="2" transform="rotate(-6 160 108)" />
      {/* Square Banh Chung */}
      <rect x="128" y="80" width="64" height="56" rx="8" fill="#22c55e" stroke="#dcfce7" strokeWidth="2" />
      {/* Lạt buộc */}
      <line x1="146" y1="78" x2="146" y2="138" stroke="#fde68a" strokeWidth="3" />
      <line x1="174" y1="78" x2="174" y2="138" stroke="#fde68a" strokeWidth="3" />
      <line x1="126" y1="98" x2="194" y2="98" stroke="#fde68a" strokeWidth="3" />
      <line x1="126" y1="118" x2="194" y2="118" stroke="#fde68a" strokeWidth="3" />
      {/* Bowls of ingredients */}
      <circle cx="52" cy="96" r="20" fill="#fff8eb" stroke="#f5c542" strokeWidth="2" />
      <circle cx="52" cy="96" r="14" fill="#fef08a" />
      <circle cx="268" cy="96" r="20" fill="#fff8eb" stroke="#f5c542" strokeWidth="2" />
      <circle cx="268" cy="96" r="14" fill="#fca5a5" />
    </svg>
  );
}

export function WordChainIllustration() {
  return (
    <svg viewBox="0 0 320 170" style={{ width: '100%', height: '165px', borderRadius: '14px', display: 'block' }} role="img" aria-label="Minh họa Nối Từ Siêu Tốc">
      <defs>
        <linearGradient id="stageBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#881337" />
          <stop offset="100%" stopColor="#3b040a" />
        </linearGradient>
      </defs>
      <rect width="320" height="170" rx="14" fill="url(#stageBg)" />
      {/* Spotlight beams */}
      <polygon points="60,0 140,170 20,170" fill="rgba(253,224,71,0.08)" />
      <polygon points="260,0 300,170 180,170" fill="rgba(253,224,71,0.08)" />
      {/* Word Cards */}
      <rect x="28" y="42" width="118" height="44" rx="10" fill="#fff8eb" stroke="#f5c542" strokeWidth="2.5" />
      <text x="87" y="69" textAnchor="middle" fill="#7a0916" fontSize="14" fontWeight="800">HOA MAI</text>
      <path d="M 152 64 L 168 64" stroke="#ffe270" strokeWidth="3" strokeLinecap="round" />
      <rect x="174" y="42" width="118" height="44" rx="10" fill="#f5c542" stroke="#fff8eb" strokeWidth="2.5" />
      <text x="233" y="69" textAnchor="middle" fill="#4a040c" fontSize="14" fontWeight="800">MAI VÀNG</text>
      {/* Gameshow Podium */}
      <rect x="95" y="112" width="130" height="40" rx="10" fill="#b8111a" stroke="#f5c542" strokeWidth="2" />
      <text x="160" y="137" textAnchor="middle" fill="#ffe270" fontSize="12" fontWeight="800">⏱️ 20s ĐẤU TRƯỜNG</text>
    </svg>
  );
}

export function KitchenIllustration() {
  return (
    <svg viewBox="0 0 320 170" style={{ width: '100%', height: '165px', borderRadius: '14px', display: 'block' }} role="img" aria-label="Minh họa Tết Kitchen Battle 3D">
      <defs>
        <linearGradient id="kitchen3dBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a0916" />
          <stop offset="100%" stopColor="#3b040a" />
        </linearGradient>
      </defs>
      <rect width="320" height="170" rx="14" fill="url(#kitchen3dBg)" />
      {/* Kitchen Counter */}
      <rect x="30" y="95" width="260" height="52" rx="10" fill="#92400e" stroke="#f5c542" strokeWidth="2.5" />
      <rect x="30" y="95" width="260" height="12" rx="6" fill="#d97706" />
      {/* Pot & Pan */}
      <ellipse cx="95" cy="88" rx="28" ry="12" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
      <rect x="73" y="65" width="44" height="22" rx="6" fill="#475569" />
      <text x="95" y="56" textAnchor="middle" fontSize="18">🍲</text>
      {/* Serving Plate */}
      <ellipse cx="170" cy="92" rx="30" ry="10" fill="#f8fafc" stroke="#f5c542" strokeWidth="2" />
      <text x="170" y="84" textAnchor="middle" fontSize="22">🟩</text>
      {/* Chef */}
      <circle cx="242" cy="64" r="16" fill="#fde68a" />
      <rect x="228" y="34" width="28" height="18" rx="6" fill="#ffffff" />
      <text x="242" y="132" textAnchor="middle" fill="#ffe270" fontSize="12" fontWeight="800">🍳 BẾP TẾT 3D</text>
    </svg>
  );
}
