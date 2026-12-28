import React from 'react';

export default function LoadingScreen() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'radial-gradient(circle, #8f0e1c 0%, #380208 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '18px',
      }}
    >
      <div
        className="animate-float"
        style={{
          fontSize: '4rem',
          filter: 'drop-shadow(0 0 20px rgba(245, 197, 66, 0.7))',
        }}
      >
        🏮
      </div>
      <h2 className="font-display text-gold-gradient" style={{ fontSize: '1.8rem', textAlign: 'center' }}>
        Tết Việt Nam 2027
      </h2>
      <p style={{ color: '#fde68a', fontSize: '0.95rem', letterSpacing: '1px' }}>
        Đang khai hội xuân may mắn...
      </p>
      <div
        style={{
          width: '180px',
          height: '5px',
          background: 'rgba(255,255,255,0.15)',
          borderRadius: '999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: '60%',
            background: 'linear-gradient(90deg, #f5c542, #f97316)',
            borderRadius: '999px',
            animation: 'loadingBar 0.8s ease-in-out infinite alternate',
          }}
        />
      </div>
      <style>{`
        @keyframes loadingBar {
          from { transform: translateX(-20%); width: 40%; }
          to { transform: translateX(120%); width: 70%; }
        }
      `}</style>
    </div>
  );
}
