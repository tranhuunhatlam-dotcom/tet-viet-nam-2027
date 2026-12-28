import React from 'react';

function Lantern({ style, delay = '0s' }) {
  return (
    <div
      className="animate-lantern"
      style={{
        position: 'fixed',
        top: 68,
        zIndex: 1,
        pointerEvents: 'none',
        animationDelay: delay,
        ...style,
      }}
      aria-hidden="true"
    >
      <svg width="56" height="96" viewBox="0 0 60 100" fill="none">
        <line x1="30" y1="0" x2="30" y2="18" stroke="#f5c542" strokeWidth="2" />
        <rect x="20" y="16" width="20" height="6" rx="2" fill="#f5c542" />
        <ellipse cx="30" cy="44" rx="22" ry="24" fill="#d91b24" stroke="#f5c542" strokeWidth="2" />
        <ellipse cx="30" cy="44" rx="11" ry="24" stroke="#f5c542" strokeWidth="1.2" opacity="0.7" />
        <rect x="20" y="66" width="20" height="6" rx="2" fill="#f5c542" />
        <line x1="25" y1="72" x2="23" y2="94" stroke="#f5c542" strokeWidth="2" />
        <line x1="30" y1="72" x2="30" y2="98" stroke="#e62e35" strokeWidth="2" />
        <line x1="35" y1="72" x2="37" y2="94" stroke="#f5c542" strokeWidth="2" />
      </svg>
    </div>
  );
}

export default function TetDecorations() {
  return (
    <>
      <div className="tet-bg-pattern" />
      <div className="tet-side-decor">
        <Lantern style={{ left: '18px' }} delay="0s" />
        <Lantern style={{ right: '18px' }} delay="1.2s" />

        {/* Câu đối đỏ 2 bên trên màn hình lớn */}
        <div
          style={{
            position: 'fixed',
            left: '16px',
            top: '200px',
            width: '44px',
            padding: '14px 6px',
            background: 'linear-gradient(180deg, #b8111a, #7a0916)',
            border: '2px solid #f5c542',
            borderRadius: '8px',
            textAlign: 'center',
            color: '#ffe270',
            fontWeight: 700,
            fontSize: '0.95rem',
            lineHeight: 1.55,
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            pointerEvents: 'none',
            zIndex: 1,
            writingMode: 'vertical-rl',
            textOrientation: 'upright',
            letterSpacing: '2px',
          }}
          className="font-calligraphy caudois"
          aria-hidden="true"
        >
          TÂN XUÂN NHƯ Ý
        </div>

        <div
          style={{
            position: 'fixed',
            right: '16px',
            top: '200px',
            width: '44px',
            padding: '14px 6px',
            background: 'linear-gradient(180deg, #b8111a, #7a0916)',
            border: '2px solid #f5c542',
            borderRadius: '8px',
            textAlign: 'center',
            color: '#ffe270',
            fontWeight: 700,
            fontSize: '0.95rem',
            lineHeight: 1.55,
            boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            pointerEvents: 'none',
            zIndex: 1,
            writingMode: 'vertical-rl',
            textOrientation: 'upright',
            letterSpacing: '2px',
          }}
          className="font-calligraphy caudois"
          aria-hidden="true"
        >
          VẠN SỰ BÌNH AN
        </div>
      </div>

      <style>{`
        @media (max-width: 1340px) {
          .caudois {
            display: none !important;
          }
        }
        @media (max-width: 768px) {
          .tet-side-decor {
            display: none;
          }
        }
      `}</style>
    </>
  );
}
