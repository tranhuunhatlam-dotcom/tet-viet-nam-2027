import React, { useState, useEffect, useCallback } from 'react';
import { PlayerProvider } from './context/PlayerContext';
import { RoomProvider, useRoom } from './context/RoomContext';
import Navbar from './components/Navbar';
import PlayerModal from './components/PlayerModal';
import FallingPetals from './components/FallingPetals';
import TetDecorations from './components/TetDecorations';
import LoadingScreen from './components/LoadingScreen';
import ToastNotification from './components/ToastNotification';
import HomePage from './pages/HomePage';
import GamesHubPage from './pages/GamesHubPage';
import RoomsPage from './pages/RoomsPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import HistoryPage from './pages/HistoryPage';
import TetFallGame from './games/fall/TetFallGame';
import BanhChungGame from './games/BanhChungGame';
import WordChainGame from './games/WordChainGame';
import TetKitchenGame from './games/kitchen/TetKitchenGame';
import { audioEngine } from './utils/audio';

function MainAppContent() {
  const { roomData } = useRoom();
  const [activePage, setActivePage] = useState('home'); // home | games | rooms | leaderboard | profile
  const [activeGame, setActiveGame] = useState(null); // null | race | banhchung | wordchain
  const [roomPresetGame, setRoomPresetGame] = useState('race');
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleToggleMusic = () => {
    const playing = audioEngine.toggleBgMusic();
    setIsMusicOn(playing);
    notify(playing ? '🎵 Đã bật nhạc xuân Tết 2027!' : '🔇 Đã tắt nhạc nền.', 'info');
  };

  const handleNavigate = (page) => {
    setActivePage(page);
    setActiveGame(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectGame = (gameId) => {
    setActivePage('games');
    setActiveGame(gameId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateRoomForGame = (gameId) => {
    setRoomPresetGame(gameId);
    setActivePage('rooms');
    setActiveGame(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderMultiplayerMatch = () => {
    if (!roomData || (roomData.status !== 'PLAYING' && roomData.status !== 'playing')) return null;
    if (roomData.gameType === 'race') {
      return <TetFallGame onBackHome={() => handleNavigate('home')} onNotify={notify} />;
    }
    if (roomData.gameType === 'banhchung') {
      return <BanhChungGame onBackHome={() => handleNavigate('home')} onNotify={notify} />;
    }
    if (roomData.gameType === 'wordchain') {
      return <WordChainGame onBackHome={() => handleNavigate('home')} onNotify={notify} />;
    }
    if (roomData.gameType === 'kitchen') {
      return <TetKitchenGame onBackHome={() => handleNavigate('home')} onNotify={notify} />;
    }
    return null;
  };

  const renderPage = () => {
    // If inside an active multiplayer match, render the synchronized game immediately
    const mpGame = renderMultiplayerMatch();
    if (mpGame) return mpGame;

    if (activePage === 'games') {
      if (activeGame === 'race') {
        return <TetFallGame onBackToGames={() => setActiveGame(null)} onBackHome={() => handleNavigate('home')} onNotify={notify} />;
      }
      if (activeGame === 'banhchung') {
        return <BanhChungGame onBackToGames={() => setActiveGame(null)} onBackHome={() => handleNavigate('home')} onNotify={notify} />;
      }
      if (activeGame === 'wordchain') {
        return <WordChainGame onBackToGames={() => setActiveGame(null)} onBackHome={() => handleNavigate('home')} onNotify={notify} />;
      }
      if (activeGame === 'kitchen') {
        return <TetKitchenGame onBackToGames={() => setActiveGame(null)} onBackHome={() => handleNavigate('home')} onNotify={notify} />;
      }
      return <GamesHubPage onSelectGame={handleSelectGame} onCreateRoomForGame={handleCreateRoomForGame} />;
    }

    if (activePage === 'rooms') {
      return <RoomsPage onNavigate={handleNavigate} onNotify={notify} initialGameType={roomPresetGame} />;
    }
    if (activePage === 'leaderboard') {
      return <LeaderboardPage />;
    }
    if (activePage === 'profile') {
      return <ProfilePage onNotify={notify} onOpenHistory={() => handleNavigate('history')} />;
    }
    if (activePage === 'history') {
      return <HistoryPage onBackProfile={() => handleNavigate('profile')} />;
    }

    return (
      <HomePage
        onNavigate={handleNavigate}
        onSelectGame={handleSelectGame}
        onCreateRoomForGame={handleCreateRoomForGame}
        onNotify={notify}
      />
    );
  };

  return (
    <>
      {loading && <LoadingScreen />}
      <TetDecorations />
      <FallingPetals />
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        isMusicOn={isMusicOn}
        onToggleMusic={handleToggleMusic}
        onNotify={notify}
      />
      <main style={{ minHeight: 'calc(100vh - 130px)' }}>{renderPage()}</main>
      <footer
        style={{
          textAlign: 'center',
          padding: '22px 16px',
          borderTop: '1px solid rgba(245, 197, 66, 0.2)',
          color: '#fde68a',
          fontSize: '0.84rem',
          position: 'relative',
          zIndex: 2,
        }}
      >
        🏮 <strong>Tết Việt Nam 2027 – Hội Xuân Online</strong> • Chúc Mừng Năm Mới Đinh Mùi An Khang Thịnh Vượng!
      </footer>
      <PlayerModal onNotify={notify} />
      <ToastNotification toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

export default function App() {
  return (
    <PlayerProvider>
      <RoomProvider>
        <MainAppContent />
      </RoomProvider>
    </PlayerProvider>
  );
}
