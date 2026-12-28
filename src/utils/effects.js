import confetti from 'canvas-confetti';
import { audioEngine } from './audio';

const TET_COLORS = ['#f5c542', '#e62e35', '#ffe270', '#f97316', '#ffffff'];

export function triggerWinConfetti() {
  confetti({
    particleCount: 80,
    spread: 75,
    origin: { y: 0.6 },
    colors: TET_COLORS,
  });
}

export function triggerFireworksBurst() {
  audioEngine.playFirework();
  const duration = 2200;
  const animationEnd = Date.now() + duration;

  const interval = setInterval(() => {
    const timeLeft = animationEnd - Date.now();
    if (timeLeft <= 0) {
      clearInterval(interval);
      return;
    }

    confetti({
      particleCount: 36,
      startVelocity: 32,
      spread: 360,
      ticks: 60,
      origin: {
        x: 0.15 + Math.random() * 0.7,
        y: 0.15 + Math.random() * 0.4,
      },
      colors: TET_COLORS,
    });
  }, 360);
}
