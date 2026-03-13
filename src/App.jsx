import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import Desktop from './components/Desktop';
import Taskbar from './components/Taskbar';
import StartMenu from './components/StartMenu';
import LoadingOverlay from './components/LoadingOverlay';
import TaskView from './components/TaskView';
import GestureManager from './components/GestureManager';
import { RecentFilesProvider } from './contexts/RecentFilesContext';
import { RecycleBinProvider } from './contexts/RecycleBinContext';
import { FileSyncProvider } from './contexts/FileSyncContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { FaWindows, FaPowerOff, FaExpand, FaRegCommentDots, FaFolder, FaCamera, FaCalculator, FaVideo, FaTerminal, FaCalendarAlt, FaTrash, FaPhone, FaFileUpload, FaGlobe, FaPencilAlt, FaMap } from 'react-icons/fa';
import Window from './components/Window';
import './index.css';

const FileExplorer = lazy(() => import('./components/FileExplorer'));
const ChatApp = lazy(() => import('./components/ChatApp'));
const Camera = lazy(() => import('./components/Camera'));
const Calculator = lazy(() => import('./components/Calculator'));
const VideoPlayer = lazy(() => import('./components/VideoPlayer'));
const NotificationCenter = lazy(() => import('./components/NotificationCenter'));
const Notepad = lazy(() => import('./components/Notepad'));
const Calendar = lazy(() => import('./components/Calendar'));
const RecycleBin = lazy(() => import('./components/RecycleBin'));
const BrowserSearch = lazy(() => import('./components/BrowserSearch'));
const Paint = lazy(() => import('./components/Paint'));
const MapApp = lazy(() => import('./components/MapApp'));

const MouseLoader = () => {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  useEffect(() => {
    let ticking = false;
    const handleMouseTouch = (e) => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          let clientX = -100, clientY = -100;
          if (e.type.startsWith('touch')) {
            clientX = e.touches[0]?.clientX || window.innerWidth / 2;
            clientY = e.touches[0]?.clientY || window.innerHeight / 2;
          } else {
            clientX = e.clientX;
            clientY = e.clientY;
          }
          setPos({ x: clientX, y: clientY });
          ticking = false;
        });
        ticking = true;
      }
    };

    document.addEventListener('mousemove', handleMouseTouch, { passive: true });
    document.addEventListener('touchmove', handleMouseTouch, { passive: true });

    if (window._lastMouseX !== undefined) {
      setPos({ x: window._lastMouseX, y: window._lastMouseY });
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseTouch);
      document.removeEventListener('touchmove', handleMouseTouch);
    };
  }, []);

  return (
    <div style={{
      position: 'fixed',
      left: pos.x > 0 ? pos.x + 15 : '50%',
      top: pos.y > 0 ? pos.y + 15 : '50%',
      transform: pos.x < 0 ? 'translate(-50%, -50%)' : 'none',
      zIndex: 9999999,
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: 'rgba(0,0,0,0.85)',
      color: '#4CAF50',
      padding: '8px 16px',
      borderRadius: '24px',
      fontSize: '14px',
      boxShadow: '0 4px 15px rgba(0,0,0,0.5)',
      border: '1px solid rgba(255,255,255,0.1)',
      fontWeight: 'bold',
      animation: 'fadeIn 0.2s ease'
    }}>
      <div style={{ animation: 'spin 1s linear infinite' }}>⏳</div>
      Cargando app...
    </div>
  );
};

if (typeof window !== 'undefined') {
  window.addEventListener('mousemove', (e) => {
    window._lastMouseX = e.clientX;
    window._lastMouseY = e.clientY;
  }, { passive: true });
}

function App() {
  // State persistence key
  const STATE_KEY = 'antigravity_desktop_state';

  // Helper to get initial state from localStorage
  const getInitialState = (key, defaultVal) => {
    try {
      const saved = localStorage.getItem(STATE_KEY);
      if (saved) {
        const state = JSON.parse(saved);
        return state[key] !== undefined ? state[key] : defaultVal;
      }
    } catch (e) {
      console.error('Error loading desktop state:', e);
    }
    return defaultVal;
  };

  const [isStartOpen, setIsStartOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragCounter = useRef(0);
  const [uploadStatus, setUploadStatus] = useState({
    isUploading: false,
    progress: 0,
    currentFile: '',
    totalFiles: 0,
    currentIndex: 0
  });
  const [isExplorerOpen, setIsExplorerOpen] = useState(() => getInitialState('isExplorerOpen', false));
  const [isExplorerMinimized, setIsExplorerMinimized] = useState(() => getInitialState('isExplorerMinimized', false));
  const [isChatOpen, setIsChatOpen] = useState(() => getInitialState('isChatOpen', false));
  const [isChatMinimized, setIsChatMinimized] = useState(() => getInitialState('isChatMinimized', false));
  const [isCameraOpen, setIsCameraOpen] = useState(() => getInitialState('isCameraOpen', false));
  const [isCameraMinimized, setIsCameraMinimized] = useState(() => getInitialState('isCameraMinimized', false));
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(() => getInitialState('isCalculatorOpen', false));
  const [isCalculatorMinimized, setIsCalculatorMinimized] = useState(() => getInitialState('isCalculatorMinimized', false));
  const [isRecycleBinOpen, setIsRecycleBinOpen] = useState(() => getInitialState('isRecycleBinOpen', false));
  const [isRecycleBinMinimized, setIsRecycleBinMinimized] = useState(() => getInitialState('isRecycleBinMinimized', false));
  const [isVideoPlayerOpen, setIsVideoPlayerOpen] = useState(() => getInitialState('isVideoPlayerOpen', false));
  const [isVideoPlayerMinimized, setIsVideoPlayerMinimized] = useState(() => getInitialState('isVideoPlayerMinimized', false));
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(() => getInitialState('isNotificationCenterOpen', false));
  const [isNotificationCenterMinimized, setIsNotificationCenterMinimized] = useState(() => getInitialState('isNotificationCenterMinimized', false));
  const [isNotepadOpen, setIsNotepadOpen] = useState(() => getInitialState('isNotepadOpen', false));
  const [isNotepadMinimized, setIsNotepadMinimized] = useState(() => getInitialState('isNotepadMinimized', false));
  const [isCalendarOpen, setIsCalendarOpen] = useState(() => getInitialState('isCalendarOpen', false));
  const [isCalendarMinimized, setIsCalendarMinimized] = useState(() => getInitialState('isCalendarMinimized', false));
  const [isCallWindowOpen, setIsCallWindowOpen] = useState(false);
  const [isCallWindowMinimized, setIsCallWindowMinimized] = useState(false);
  const [isBrowserSearchOpen, setIsBrowserSearchOpen] = useState(() => getInitialState('isBrowserSearchOpen', false));
  const [isBrowserSearchMinimized, setIsBrowserSearchMinimized] = useState(() => getInitialState('isBrowserSearchMinimized', false));
  const [isPaintOpen, setIsPaintOpen] = useState(() => getInitialState('isPaintOpen', false));
  const [isPaintMinimized, setIsPaintMinimized] = useState(() => getInitialState('isPaintMinimized', false));
  const [isMapOpen, setIsMapOpen] = useState(() => getInitialState('isMapOpen', false));
  const [isMapMinimized, setIsMapMinimized] = useState(() => getInitialState('isMapMinimized', false));
  const [globalCallUI, setGlobalCallUI] = useState(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isShutDown, setIsShutDown] = useState(false);
  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = getInitialState('isLightMode', null);
    if (saved !== null) return saved;
    return !window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [openedApps, setOpenedApps] = useState(() => ({
    explorer: getInitialState('isExplorerOpen', false),
    chat: getInitialState('isChatOpen', false),
    camera: getInitialState('isCameraOpen', false),
    calculator: getInitialState('isCalculatorOpen', false),
    recycleBin: getInitialState('isRecycleBinOpen', false),
    videoPlayer: getInitialState('isVideoPlayerOpen', false),
    notificationCenter: getInitialState('isNotificationCenterOpen', false),
    notepad: getInitialState('isNotepadOpen', false),
    calendar: getInitialState('isCalendarOpen', false),
    browserSearch: getInitialState('isBrowserSearchOpen', false),
    paint: getInitialState('isPaintOpen', false),
    map: getInitialState('isMapOpen', false)
  }));

  useEffect(() => {
    setOpenedApps(prev => {
      let changed = false;
      const next = { ...prev };
      if (isExplorerOpen && !prev.explorer) { next.explorer = true; changed = true; }
      if (isChatOpen && !prev.chat) { next.chat = true; changed = true; }
      if (isCameraOpen && !prev.camera) { next.camera = true; changed = true; }
      if (isCalculatorOpen && !prev.calculator) { next.calculator = true; changed = true; }
      if (isRecycleBinOpen && !prev.recycleBin) { next.recycleBin = true; changed = true; }
      if (isVideoPlayerOpen && !prev.videoPlayer) { next.videoPlayer = true; changed = true; }
      if (isNotificationCenterOpen && !prev.notificationCenter) { next.notificationCenter = true; changed = true; }
      if (isNotepadOpen && !prev.notepad) { next.notepad = true; changed = true; }
      if (isCalendarOpen && !prev.calendar) { next.calendar = true; changed = true; }
      if (isBrowserSearchOpen && !prev.browserSearch) { next.browserSearch = true; changed = true; }
      if (isPaintOpen && !prev.paint) { next.paint = true; changed = true; }
      if (isMapOpen && !prev.map) { next.map = true; changed = true; }
      return changed ? next : prev;
    });
  }, [
    isExplorerOpen, isChatOpen, isCameraOpen, isCalculatorOpen, isRecycleBinOpen,
    isVideoPlayerOpen, isNotificationCenterOpen, isNotepadOpen, isCalendarOpen,
    isBrowserSearchOpen, isPaintOpen, isMapOpen
  ]);

  // Window stack management
  const [windowStack, setWindowStack] = useState(() => getInitialState('windowStack', ['explorer', 'chat', 'camera', 'calculator', 'videoPlayer', 'notificationCenter', 'notepad', 'calendar', 'recycleBin', 'call', 'paint', 'map']));
  const [isAnyWindowMaximized, setIsAnyWindowMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTaskViewOpen, setIsTaskViewOpen] = useState(false);

  const toggleTaskView = () => setIsTaskViewOpen(!isTaskViewOpen);

  // Refs for refreshing components
  const fileExplorerRef = useRef(null);
  const videoPlayerRef = useRef(null);

  // Mobile detection
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Floating button state (persists in App)
  const [floatingBtnPos, setFloatingBtnPos] = useState({ x: 20, y: window.innerHeight - 100 });
  const [isDraggingFloatingBtn, setIsDraggingFloatingBtn] = useState(false);
  const [floatingBtnOffset, setFloatingBtnOffset] = useState({ x: 0, y: 0 });
  const hasFloatingBtnMoved = useRef(false);

  // Screen Wake Lock to prevent sleep
  const wakeLockRef = useRef(null);

  const requestWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        console.log('Wake Lock acquired! Screen will not sleep.');

        wakeLockRef.current.addEventListener('release', () => {
          console.log('Wake Lock was released');
        });
      } catch (err) {
        console.error(`Wake Lock Error: ${err.name}, ${err.message}`);
      }
    }
  };

  // PWA Installation
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      // Solo cambiar automáticamente si no hay una preferencia guardada manualmente
      // O si queremos que siempre siga al sistema si el usuario no ha interactuado mucho.
      // Por simplicidad, sigamos al sistema si cambia y no hemos forzado uno en esta sesión.
      const saved = localStorage.getItem(STATE_KEY);
      if (saved) {
        const state = JSON.parse(saved);
        if (state.isLightMode !== undefined) return;
      }
      setIsLightMode(!e.matches);
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else {
      // Fallback para navegadores antiguos
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
  }, []);

  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      console.log('Capture beforeinstallprompt event');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to the install prompt: ${outcome}`);
    setDeferredPrompt(null);
  };

  // Check for Chat Auto-start preference
  useEffect(() => {
    const shouldAutoStartChat = localStorage.getItem('chat_auto_start') === 'true';
    if (shouldAutoStartChat) {
      setIsChatOpen(true);
      // Ensure it's not minimized if auto-started (optional, but good UX)
      setIsChatMinimized(false);
    }
  }, []);

  useEffect(() => {
    requestWakeLock();

    const handleVisibilityChange = () => {
      if (wakeLockRef.current !== null && document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleShutDownEvent = () => {
      setIsShutDown(true);
    };

    window.addEventListener('antigravity_shutdown', handleShutDownEvent);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('antigravity_shutdown', handleShutDownEvent);
      if (wakeLockRef.current) {
        wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    };
  }, []);

  // Save desktop state whenever it changes
  useEffect(() => {
    const state = {
      isExplorerOpen, isExplorerMinimized,
      isChatOpen, isChatMinimized,
      isCameraOpen, isCameraMinimized,
      isCalculatorOpen, isCalculatorMinimized,
      isRecycleBinOpen, isRecycleBinMinimized,
      isVideoPlayerOpen, isVideoPlayerMinimized,
      isNotificationCenterOpen, isNotificationCenterMinimized,
      isNotepadOpen, isNotepadMinimized,
      isCalendarOpen, isCalendarMinimized,
      isCallWindowOpen, isCallWindowMinimized,
      isBrowserSearchOpen, isBrowserSearchMinimized,
      isPaintOpen, isPaintMinimized,
      isMapOpen, isMapMinimized,
      windowStack,
      isLightMode
    };
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  }, [
    isExplorerOpen, isExplorerMinimized,
    isChatOpen, isChatMinimized,
    isCameraOpen, isCameraMinimized,
    isCalculatorOpen, isCalculatorMinimized,
    isRecycleBinOpen, isRecycleBinMinimized,
    isVideoPlayerOpen, isVideoPlayerMinimized,
    isNotificationCenterOpen, isNotificationCenterMinimized,
    isNotepadOpen, isNotepadMinimized,
    isCalendarOpen, isCalendarMinimized,
    isCallWindowOpen, isCallWindowMinimized,
    isBrowserSearchOpen, isBrowserSearchMinimized,
    isPaintOpen, isPaintMinimized,
    isMapOpen, isMapMinimized,
    windowStack,
    isLightMode
  ]);

  // Reorder stack to bring window to front
  const bringToFront = (windowName) => {
    setWindowStack(prev => {
      // Remove the window from current position and push to top (end of array)
      const newStack = prev.filter(name => name !== windowName);
      newStack.push(windowName);
      return newStack;
    });
    setIsStartOpen(false); // Close Start Menu when interacting with any window
  };

  // Helper to get z-index based on stack position
  const getZIndex = (windowName) => {
    return 100 + windowStack.indexOf(windowName);
  };

  const toggleStartMenu = () => {
    setIsStartOpen(!isStartOpen);
  };

  const toggleTheme = () => {
    setIsLightMode(prev => !prev);
  };

  const closeStartMenu = (e) => {
    if (isStartOpen && !e.target.closest('.start-menu') && !e.target.closest('.start-btn') && !e.target.closest('.floating-taskbar-btn')) {
      setIsStartOpen(false);
    }
  };

  // Floating button handlers
  const handleFloatingBtnMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    hasFloatingBtnMoved.current = false;
    setIsDraggingFloatingBtn(true);
    setFloatingBtnOffset({
      x: e.clientX - floatingBtnPos.x,
      y: e.clientY - floatingBtnPos.y
    });
  };

  const handleFloatingBtnMouseMove = (e) => {
    if (isDraggingFloatingBtn) {
      hasFloatingBtnMoved.current = true;
      const newX = Math.max(0, e.clientX - floatingBtnOffset.x);
      const newY = Math.max(0, Math.min(window.innerHeight - 60, e.clientY - floatingBtnOffset.y));
      setFloatingBtnPos({ x: newX, y: newY });
    }
  };

  // Touch handlers for mobile
  const handleFloatingBtnTouchStart = (e) => {
    // Note: Don't preventDefault here as it might block the click/tap detection
    hasFloatingBtnMoved.current = false;
    setIsDraggingFloatingBtn(true);
    const touch = e.touches[0];
    setFloatingBtnOffset({
      x: touch.clientX - floatingBtnPos.x,
      y: touch.clientY - floatingBtnPos.y
    });
  };

  const handleFloatingBtnTouchMove = (e) => {
    if (isDraggingFloatingBtn) {
      hasFloatingBtnMoved.current = true;
      const touch = e.touches[0];
      const newX = Math.max(0, touch.clientX - floatingBtnOffset.x);
      const newY = Math.max(0, Math.min(window.innerHeight - 60, touch.clientY - floatingBtnOffset.y));
      setFloatingBtnPos({ x: newX, y: newY });

      // Prevent scrolling while dragging
      if (e.cancelable) e.preventDefault();
    }
  };

  const handleFloatingBtnMouseUp = () => {
    setIsDraggingFloatingBtn(false);
  };

  const handleFloatingBtnClick = (e) => {
    e.stopPropagation();
    if (hasFloatingBtnMoved.current) return;
    toggleStartMenu();
  };

  useEffect(() => {
    if (isDraggingFloatingBtn) {
      document.addEventListener('mousemove', handleFloatingBtnMouseMove);
      document.addEventListener('mouseup', handleFloatingBtnMouseUp);
      document.addEventListener('touchmove', handleFloatingBtnTouchMove, { passive: false });
      document.addEventListener('touchend', handleFloatingBtnMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleFloatingBtnMouseMove);
      document.removeEventListener('mouseup', handleFloatingBtnMouseUp);
      document.removeEventListener('touchmove', handleFloatingBtnTouchMove);
      document.removeEventListener('touchend', handleFloatingBtnMouseUp);
    };
  }, [isDraggingFloatingBtn, floatingBtnOffset]);

  // Window Actions
  const openExplorer = () => {
    setIsExplorerOpen(true);
    setIsExplorerMinimized(false);
    bringToFront('explorer');
  };

  const toggleExplorerMinimize = () => {
    if (!isExplorerOpen) {
      openExplorer();
    } else if (isExplorerMinimized) {
      setIsExplorerMinimized(false);
      bringToFront('explorer');
    } else if (windowStack[windowStack.length - 1] === 'explorer') {
      setIsExplorerMinimized(true);
    } else {
      bringToFront('explorer');
    }
  };

  const openChat = () => {
    setIsChatOpen(true);
    setIsChatMinimized(false);
    bringToFront('chat');
  };

  const toggleChatMinimize = () => {
    if (!isChatOpen) {
      openChat();
    } else if (isChatMinimized) {
      setIsChatMinimized(false);
      bringToFront('chat');
    } else if (windowStack[windowStack.length - 1] === 'chat') {
      setIsChatMinimized(true);
    } else {
      bringToFront('chat');
    }
  };

  const openCamera = () => {
    setIsCameraOpen(true);
    setIsCameraMinimized(false);
    bringToFront('camera');
  };

  const toggleCameraMinimize = () => {
    if (!isCameraOpen) {
      openCamera();
    } else if (isCameraMinimized) {
      setIsCameraMinimized(false);
      bringToFront('camera');
    } else if (windowStack[windowStack.length - 1] === 'camera') {
      setIsCameraMinimized(true);
    } else {
      bringToFront('camera');
    }
  };

  const openCalculator = () => {
    setIsCalculatorOpen(true);
    setIsCalculatorMinimized(false);
    bringToFront('calculator');
  };

  const toggleCalculatorMinimize = () => {
    if (!isCalculatorOpen) {
      openCalculator();
    } else if (isCalculatorMinimized) {
      setIsCalculatorMinimized(false);
      bringToFront('calculator');
    } else if (windowStack[windowStack.length - 1] === 'calculator') {
      setIsCalculatorMinimized(true);
    } else {
      bringToFront('calculator');
    }
  };

  const openRecycleBin = () => {
    setIsRecycleBinOpen(true);
    setIsRecycleBinMinimized(false);
    bringToFront('recycleBin');
  };

  const toggleRecycleBinMinimize = () => {
    if (!isRecycleBinOpen) {
      openRecycleBin();
    } else if (isRecycleBinMinimized) {
      setIsRecycleBinMinimized(false);
      bringToFront('recycleBin');
    } else if (windowStack[windowStack.length - 1] === 'recycleBin') {
      setIsRecycleBinMinimized(true);
    } else {
      bringToFront('recycleBin');
    }
  };

  // Get list of open apps for Task View
  const getOpenApps = () => {
    const apps = [];
    if (isExplorerOpen) apps.push({ id: 'explorer', name: 'File Explorer', icon: <FaFolder />, color: '#e8b339', isMinimized: isExplorerMinimized });
    if (isChatOpen) apps.push({ id: 'chat', name: 'Chat', icon: <FaRegCommentDots />, color: '#fff', isMinimized: isChatMinimized });
    if (isCameraOpen) apps.push({ id: 'camera', name: 'Camera', icon: <FaCamera />, color: '#4CAF50', isMinimized: isCameraMinimized });
    if (isCalculatorOpen) apps.push({ id: 'calculator', name: 'Calculator', icon: <FaCalculator />, color: '#0078d4', isMinimized: isCalculatorMinimized });
    if (isVideoPlayerOpen) apps.push({ id: 'videoPlayer', name: 'Video Player', icon: <FaVideo />, color: '#a32f2f', isMinimized: isVideoPlayerMinimized });
    if (isNotificationCenterOpen) apps.push({ id: 'notificationCenter', name: 'System Log', icon: <FaTerminal />, color: '#333', isMinimized: isNotificationCenterMinimized });
    if (isNotepadOpen) apps.push({ id: 'notepad', name: 'Notepad', icon: <FaTerminal />, color: '#f1c40f', isMinimized: isNotepadMinimized });
    if (isCalendarOpen) apps.push({ id: 'calendar', name: 'Calendar', icon: <FaCalendarAlt />, color: '#0078d4', isMinimized: isCalendarMinimized });
    if (isRecycleBinOpen) apps.push({ id: 'recycleBin', name: 'Recycle Bin', icon: <FaTrash />, color: '#ccc', isMinimized: isRecycleBinMinimized });
    if (isBrowserSearchOpen) apps.push({ id: 'browserSearch', name: 'Browser', icon: <FaGlobe />, color: '#4285F4', isMinimized: isBrowserSearchMinimized });
    if (isPaintOpen) apps.push({ id: 'paint', name: 'Paint', icon: <FaPencilAlt />, color: '#ff6b6b', isMinimized: isPaintMinimized });
    if (isMapOpen) apps.push({ id: 'map', name: 'Map', icon: <FaMap />, color: '#4CAF50', isMinimized: isMapMinimized });

    // Sort by window stack (top windows first)
    return apps.sort((a, b) => windowStack.indexOf(b.id) - windowStack.indexOf(a.id));
  };

  const handleSelectApp = (appId) => {
    setIsTaskViewOpen(false);
    switch (appId) {
      case 'explorer': openExplorer(); break;
      case 'chat': openChat(); break;
      case 'camera': openCamera(); break;
      case 'calculator': openCalculator(); break;
      case 'videoPlayer': openVideoPlayer(); break;
      case 'notificationCenter': openNotificationCenter(); break;
      case 'notepad': openNotepad(); break;
      case 'calendar': openCalendar(); break;
      case 'recycleBin': openRecycleBin(); break;
      case 'browserSearch': openBrowserSearch(); break;
      case 'paint': openPaint(); break;
      case 'map': openMap(); break;
      default: break;
    }
  };

  const openMap = () => {
    setIsMapOpen(true);
    setIsMapMinimized(false);
    bringToFront('map');
  };

  const toggleMapMinimize = () => {
    if (!isMapOpen) {
      openMap();
    } else if (isMapMinimized) {
      setIsMapMinimized(false);
      bringToFront('map');
    } else if (windowStack[windowStack.length - 1] === 'map') {
      setIsMapMinimized(true);
    } else {
      bringToFront('map');
    }
  };

  const openVideoPlayer = () => {
    setIsVideoPlayerOpen(true);
    setIsVideoPlayerMinimized(false);
    bringToFront('videoPlayer');
  };

  const toggleVideoPlayerMinimize = () => {
    if (!isVideoPlayerOpen) {
      openVideoPlayer();
    } else if (isVideoPlayerMinimized) {
      setIsVideoPlayerMinimized(false);
      bringToFront('videoPlayer');
    } else if (windowStack[windowStack.length - 1] === 'videoPlayer') {
      setIsVideoPlayerMinimized(true);
    } else {
      bringToFront('videoPlayer');
    }
  };

  const openNotificationCenter = () => {
    setIsNotificationCenterOpen(true);
    setIsNotificationCenterMinimized(false);
    bringToFront('notificationCenter');
  };

  const toggleNotificationCenterMinimize = () => {
    if (!isNotificationCenterOpen) {
      openNotificationCenter();
    } else if (isNotificationCenterMinimized) {
      setIsNotificationCenterMinimized(false);
      bringToFront('notificationCenter');
    } else if (windowStack[windowStack.length - 1] === 'notificationCenter') {
      setIsNotificationCenterMinimized(true);
    } else {
      bringToFront('notificationCenter');
    }
  };

  const openNotepad = () => {
    setIsNotepadOpen(true);
    setIsNotepadMinimized(false);
    bringToFront('notepad');
  };

  const toggleNotepadMinimize = () => {
    if (!isNotepadOpen) {
      openNotepad();
    } else if (isNotepadMinimized) {
      setIsNotepadMinimized(false);
      bringToFront('notepad');
    } else if (windowStack[windowStack.length - 1] === 'notepad') {
      setIsNotepadMinimized(true);
    } else {
      bringToFront('notepad');
    }
  };

  const openCalendar = () => {
    setIsCalendarOpen(true);
    setIsCalendarMinimized(false);
    bringToFront('calendar');
  };

  const handleFileClick = (file) => {
    // file: { name, path, type, ... }
    const isText = file.name.toLowerCase().endsWith('.txt');

    if (isText) {
      openNotepad();
    } else {
      const filePath = file.path || file.name;
      const pathParts = filePath.split('/').filter(part => part).map(part => encodeURIComponent(part));
      const url = `/uploads/${pathParts.join('/')}`;
      window.open(url, '_blank');
    }
    setIsStartOpen(false);
  };

  const toggleCalendarMinimize = () => {
    if (!isCalendarOpen) {
      openCalendar();
    } else if (isCalendarMinimized) {
      setIsCalendarMinimized(false);
      bringToFront('calendar');
    } else if (windowStack[windowStack.length - 1] === 'calendar') {
      setIsCalendarMinimized(true);
    } else {
      bringToFront('calendar');
    }
  };

  const openBrowserSearch = () => {
    setIsBrowserSearchOpen(true);
    setIsBrowserSearchMinimized(false);
    bringToFront('browserSearch');
  };

  const toggleBrowserSearchMinimize = () => {
    if (!isBrowserSearchOpen) {
      openBrowserSearch();
    } else if (isBrowserSearchMinimized) {
      setIsBrowserSearchMinimized(false);
      bringToFront('browserSearch');
    } else if (windowStack[windowStack.length - 1] === 'browserSearch') {
      setIsBrowserSearchMinimized(true);
    } else {
      bringToFront('browserSearch');
    }
  };

  const openPaint = () => {
    setIsPaintOpen(true);
    setIsPaintMinimized(false);
    bringToFront('paint');
  };

  const togglePaintMinimize = () => {
    if (!isPaintOpen) {
      openPaint();
    } else if (isPaintMinimized) {
      setIsPaintMinimized(false);
      bringToFront('paint');
    } else if (windowStack[windowStack.length - 1] === 'paint') {
      setIsPaintMinimized(true);
    } else {
      bringToFront('paint');
    }
  };

  const openCallWindow = () => {
    setIsCallWindowOpen(true);
    setIsCallWindowMinimized(false);
    bringToFront('call');
  };

  const toggleCallWindowMinimize = () => {
    if (!isCallWindowOpen) {
      openCallWindow();
    } else if (isCallWindowMinimized) {
      setIsCallWindowMinimized(false);
      bringToFront('call');
    } else if (windowStack[windowStack.length - 1] === 'call') {
      setIsCallWindowMinimized(true);
    } else {
      bringToFront('call');
    }
  };

  // Refresh handlers
  const handleRefreshExplorer = async () => {
    if (fileExplorerRef.current) {
      await fileExplorerRef.current.refresh();
    }
  };

  const handleRefreshVideoPlayer = async () => {
    if (videoPlayerRef.current) {
      await videoPlayerRef.current.refresh();
    }
  };

  // Fullscreen management
  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullScreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullScreenChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      const elem = document.documentElement;
      const requestMethod = elem.requestFullscreen || elem.webkitRequestFullscreen || elem.mozRequestFullScreen || elem.msRequestFullscreen;

      if (requestMethod) {
        requestMethod.call(elem).catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
        });
      } else {
        // Fallback for iOS Safari which doesn't support the Fullscreen API on the root element
        alert("Para pantalla completa en iPhone:\n1. Toca el botón 'Compartir' 📤\n2. Elige 'Añadir a pantalla de inicio' ➕\n3. Abre la App desde tu escritorio.");
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  };

  const handleSwipeUp = () => {
    if (isMobile) {
      setIsTaskViewOpen(true);
      setIsStartOpen(false);
    }
  };

  const handleSwipeDown = () => {
    if (isMobile && windowStack.length > 0) {
      const topWindow = windowStack[windowStack.length - 1];
      switch (topWindow) {
        case 'explorer': if (isExplorerOpen) setIsExplorerMinimized(true); break;
        case 'chat': if (isChatOpen) setIsChatMinimized(true); break;
        case 'camera': if (isCameraOpen) setIsCameraMinimized(true); break;
        case 'calculator': if (isCalculatorOpen) setIsCalculatorMinimized(true); break;
        case 'videoPlayer': if (isVideoPlayerOpen) setIsVideoPlayerMinimized(true); break;
        case 'notificationCenter': if (isNotificationCenterOpen) setIsNotificationCenterMinimized(true); break;
        case 'notepad': if (isNotepadOpen) setIsNotepadMinimized(true); break;
        case 'calendar': if (isCalendarOpen) setIsCalendarMinimized(true); break;
        case 'recycleBin': if (isRecycleBinOpen) setIsRecycleBinMinimized(true); break;
        case 'browserSearch': if (isBrowserSearchOpen) setIsBrowserSearchMinimized(true); break;
        case 'paint': if (isPaintOpen) setIsPaintMinimized(true); break;
        case 'map': if (isMapOpen) setIsMapMinimized(true); break;
        default: break;
      }
    }
  };

  const handleSwipeLeft = () => {
    if (isMobile) {
      openNotificationCenter();
    }
  };

  const handleSwipeRight = () => {
    if (isMobile) {
      setIsStartOpen(true);
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    // Solo mostrar el overlay si son archivos externos (Files) 
    // y NO es un drag interno del sistema (application/json)
    if (e.dataTransfer.types && e.dataTransfer.types.includes('Files') && !e.dataTransfer.types.includes('application/json')) {
      dragCounter.current += 1;
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    if (e.dataTransfer.types && e.dataTransfer.types.includes('Files') && !e.dataTransfer.types.includes('application/json')) {
      dragCounter.current -= 1;
      if (dragCounter.current <= 0) {
        dragCounter.current = 0;
        setIsDraggingFile(false);
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDraggingFile(false);
    dragCounter.current = 0;

    // Si es un drag interno o si otro componente ya manejó el drop, lo ignoramos
    if (e.nativeEvent.dropHandled || e.dataTransfer.types.includes('application/json')) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      setUploadStatus({ isUploading: true, progress: 0, currentFile: '', totalFiles: files.length, currentIndex: 0 });

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const type = file.type;
        const name = file.name.toLowerCase();
        let targetFolder = 'Desktop';

        if (type.startsWith('image/')) {
          targetFolder = 'Pictures';
        } else if (type.startsWith('video/')) {
          targetFolder = 'Videos';
        } else if (type.startsWith('audio/')) {
          targetFolder = 'Music';
        } else if (
          name.endsWith('.pdf') || name.endsWith('.doc') ||
          name.endsWith('.docx') || name.endsWith('.txt') ||
          name.endsWith('.xlsx') || name.endsWith('.csv')
        ) {
          targetFolder = 'Documents';
        } else if (
          name.endsWith('.zip') || name.endsWith('.rar') ||
          name.endsWith('.exe') || name.endsWith('.msi')
        ) {
          targetFolder = 'Downloads';
        }

        setUploadStatus(prev => ({ ...prev, currentFile: file.name, currentIndex: i + 1, progress: 0 }));

        await new Promise((resolve) => {
          const xhr = new XMLHttpRequest();
          const formData = new FormData();
          formData.append('file', file);

          xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
              const progress = Math.round((event.loaded / event.total) * 100);
              setUploadStatus(prev => ({ ...prev, progress }));
            }
          });

          xhr.addEventListener('load', () => {
            if (xhr.status < 200 || xhr.status >= 300) {
              console.error('Failed to upload', name);
            }
            resolve();
          });

          xhr.addEventListener('error', () => {
            console.error('Upload error', name);
            resolve();
          });

          xhr.open('POST', `/api/upload?path=${encodeURIComponent(targetFolder)}`);
          xhr.send(formData);
        });
      }
      setUploadStatus({ isUploading: false, progress: 0, currentFile: '', totalFiles: 0, currentIndex: 0 });
      handleRefreshExplorer();
    }
  };

  return (
    <SettingsProvider>
      <FileSyncProvider>
        <NotificationProvider>
          <RecentFilesProvider>
            <RecycleBinProvider>
              <div
                className={`app-container ${isInitialLoading ? 'app-no-loading' : ''} ${isDraggingFile ? 'dragging-file' : ''} ${isLightMode ? 'light-mode' : ''}`}
                onClick={closeStartMenu}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                {isDraggingFile && (
                  <div className="drag-drop-overlay">
                    <div className="drag-drop-content">
                      <FaFileUpload size={64} color="#f5f5f5" />
                      <h2>Suelta los archivos aquí para subirlos</h2>
                      <p>Se guardarán automáticamente en la carpeta correcta.</p>
                    </div>
                  </div>
                )}
                {uploadStatus.isUploading && (
                  <div className="global-upload-progress">
                    <div className="global-upload-progress-info">
                      <span>Subiendo archivo {uploadStatus.currentIndex} de {uploadStatus.totalFiles}...</span>
                      <span className="global-upload-progress-pct">{uploadStatus.progress}%</span>
                    </div>
                    <div className="global-upload-progress-filename" title={uploadStatus.currentFile}>
                      {uploadStatus.currentFile}
                    </div>
                    <div className="global-upload-progress-bar">
                      <div className="global-upload-progress-fill" style={{ width: `${uploadStatus.progress}%` }}></div>
                    </div>
                  </div>
                )}
                <GestureManager
                  onSwipeUp={handleSwipeUp}
                  onSwipeDown={handleSwipeDown}
                  onSwipeLeft={handleSwipeLeft}
                  onSwipeRight={handleSwipeRight}
                />
                <LoadingOverlay isVisible={isInitialLoading} onFinished={() => setIsInitialLoading(false)} />
                <Desktop
                  onIconDoubleClick={openExplorer}
                  onChatOpen={openChat}
                  onCameraOpen={openCamera}
                  onCalculatorOpen={openCalculator}
                  onVideoPlayerOpen={openVideoPlayer}
                  onNotepadOpen={openNotepad}
                  onCalendarOpen={openCalendar}
                  onBrowserSearchOpen={openBrowserSearch}
                  onRecycleBinOpen={openRecycleBin}
                  onNotificationCenterOpen={openNotificationCenter}
                  onPaintOpen={openPaint}
                  onMapOpen={openMap}
                />

                <Suspense fallback={<MouseLoader />}>
                  {openedApps.explorer && (
                    <FileExplorer
                      ref={fileExplorerRef}
                      isOpen={isExplorerOpen}
                      onClose={() => setIsExplorerOpen(false)}
                      isMinimized={isExplorerMinimized}
                      onMinimize={toggleExplorerMinimize}
                      onStartClick={toggleStartMenu}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('explorer') }}
                      onMouseDown={() => bringToFront('explorer')}
                      onRecycleBinOpen={openRecycleBin}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.browserSearch && (
                    <BrowserSearch
                      isOpen={isBrowserSearchOpen}
                      onClose={() => setIsBrowserSearchOpen(false)}
                      isMinimized={isBrowserSearchMinimized}
                      onMinimize={toggleBrowserSearchMinimize}
                      onStartClick={toggleStartMenu}
                      style={{ zIndex: getZIndex('browserSearch') }}
                      onMouseDown={() => bringToFront('browserSearch')}
                      onMaximizeChange={setIsAnyWindowMaximized}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.chat && (
                    <ChatApp
                      isOpen={isChatOpen}
                      onClose={() => setIsChatOpen(false)}
                      isMinimized={isChatMinimized}
                      onMinimize={toggleChatMinimize}
                      onStartClick={toggleStartMenu}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('chat') }}
                      onMouseDown={() => bringToFront('chat')}
                      setGlobalCallUI={setGlobalCallUI}
                      onCallStateChange={(active) => {
                        if (active) {
                          setIsCallWindowOpen(true);
                          setIsCallWindowMinimized(false);
                          bringToFront('call');
                        } else {
                          setIsCallWindowOpen(false);
                        }
                      }}
                    />
                  )}
                </Suspense>
                {isCallWindowOpen && (
                  <Window
                    title="Videollamada"
                    icon={<FaPhone />}
                    isOpen={isCallWindowOpen}
                    onClose={() => setIsCallWindowOpen(false)}
                    isMinimized={isCallWindowMinimized}
                    onMinimize={toggleCallWindowMinimize}
                    onMouseDown={() => bringToFront('call')}
                    style={{ zIndex: getZIndex('call') }}
                  >
                    <div className="call-window-content" style={{ height: '100%', width: '100%' }}>
                      {globalCallUI}
                    </div>
                  </Window>
                )}
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.camera && (
                    <Camera
                      isOpen={isCameraOpen}
                      onClose={() => setIsCameraOpen(false)}
                      isMinimized={isCameraMinimized}
                      onMinimize={toggleCameraMinimize}
                      onStartClick={toggleStartMenu}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('camera') }}
                      onMouseDown={() => bringToFront('camera')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.calculator && (
                    <Calculator
                      isOpen={isCalculatorOpen}
                      onClose={() => setIsCalculatorOpen(false)}
                      isMinimized={isCalculatorMinimized}
                      onMinimize={toggleCalculatorMinimize}
                      onStartClick={toggleStartMenu}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('calculator') }}
                      onMouseDown={() => bringToFront('calculator')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.videoPlayer && (
                    <VideoPlayer
                      ref={videoPlayerRef}
                      isOpen={isVideoPlayerOpen}
                      onClose={() => setIsVideoPlayerOpen(false)}
                      isMinimized={isVideoPlayerMinimized}
                      onMinimize={toggleVideoPlayerMinimize}
                      onStartClick={toggleStartMenu}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('videoPlayer') }}
                      onMouseDown={() => bringToFront('videoPlayer')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.notificationCenter && (
                    <NotificationCenter
                      isOpen={isNotificationCenterOpen}
                      onClose={() => setIsNotificationCenterOpen(false)}
                      isMinimized={isNotificationCenterMinimized}
                      onMinimize={toggleNotificationCenterMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('notificationCenter') }}
                      onMouseDown={() => bringToFront('notificationCenter')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.notepad && (
                    <Notepad
                      isOpen={isNotepadOpen}
                      onClose={() => setIsNotepadOpen(false)}
                      isMinimized={isNotepadMinimized}
                      onMinimize={toggleNotepadMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('notepad') }}
                      onMouseDown={() => bringToFront('notepad')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.calendar && (
                    <Calendar
                      isOpen={isCalendarOpen}
                      onClose={() => setIsCalendarOpen(false)}
                      isMinimized={isCalendarMinimized}
                      onMinimize={toggleCalendarMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('calendar') }}
                      onMouseDown={() => bringToFront('calendar')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.recycleBin && (
                    <RecycleBin
                      isOpen={isRecycleBinOpen}
                      onClose={() => setIsRecycleBinOpen(false)}
                      isMinimized={isRecycleBinMinimized}
                      onMinimize={toggleRecycleBinMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('recycleBin') }}
                      onMouseDown={() => bringToFront('recycleBin')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.paint && (
                    <Paint
                      isOpen={isPaintOpen}
                      onClose={() => setIsPaintOpen(false)}
                      isMinimized={isPaintMinimized}
                      onMinimize={togglePaintMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('paint') }}
                      onMouseDown={() => bringToFront('paint')}
                    />
                  )}
                </Suspense>
                <Suspense fallback={<MouseLoader />}>
                  {openedApps.map && (
                    <MapApp
                      isOpen={isMapOpen}
                      onClose={() => setIsMapOpen(false)}
                      isMinimized={isMapMinimized}
                      onMinimize={toggleMapMinimize}
                      onMaximizeChange={setIsAnyWindowMaximized}
                      style={{ zIndex: getZIndex('map') }}
                      onMouseDown={() => bringToFront('map')}
                    />
                  )}
                </Suspense>
                <StartMenu
                  isOpen={isStartOpen}
                  onExplorerOpen={openExplorer}
                  onChatOpen={openChat}
                  onCameraOpen={openCamera}
                  onCalculatorOpen={openCalculator}
                  onVideoPlayerOpen={openVideoPlayer}
                  onNotificationCenterOpen={openNotificationCenter}
                  onNotepadOpen={openNotepad}
                  onCalendarOpen={openCalendar}
                  onBrowserSearchOpen={openBrowserSearch}
                  onPaintOpen={openPaint}
                  onMapOpen={openMap}
                  onFileClick={handleFileClick}
                  onClose={() => setIsStartOpen(false)}
                  isInstallable={!!deferredPrompt}
                  onInstallApp={handleInstallApp}
                  isLightMode={isLightMode}
                  onThemeToggle={toggleTheme}
                />
                <Taskbar
                  onStartClick={toggleStartMenu}
                  isStartOpen={isStartOpen}
                  onTaskViewClick={toggleTaskView}
                  onExplorerClick={toggleExplorerMinimize}
                  isExplorerOpen={isExplorerOpen}
                  onChatClick={toggleChatMinimize}
                  isChatOpen={isChatOpen}
                  onCameraClick={toggleCameraMinimize}
                  isCameraOpen={isCameraOpen}
                  onCalculatorClick={toggleCalculatorMinimize}
                  isCalculatorOpen={isCalculatorOpen}
                  onVideoPlayerClick={toggleVideoPlayerMinimize}
                  isVideoPlayerOpen={isVideoPlayerOpen}
                  onNotificationCenterClick={toggleNotificationCenterMinimize}
                  isNotificationCenterOpen={isNotificationCenterOpen}
                  onNotepadClick={toggleNotepadMinimize}
                  isNotepadOpen={isNotepadOpen}
                  onCalendarClick={toggleCalendarMinimize}
                  isCalendarOpen={isCalendarOpen}
                  onBrowserSearchClick={toggleBrowserSearchMinimize}
                  onPaintClick={togglePaintMinimize}
                  isPaintOpen={isPaintOpen}
                  onMapClick={toggleMapMinimize}
                  isMapOpen={isMapOpen}
                  onCallWindowClick={toggleCallWindowMinimize}
                  isCallWindowOpen={isCallWindowOpen}
                  onRefreshExplorer={handleRefreshExplorer}
                  onRefreshVideoPlayer={handleRefreshVideoPlayer}
                />

                <TaskView
                  isOpen={isTaskViewOpen}
                  openApps={getOpenApps()}
                  onSelectApp={handleSelectApp}
                  onClose={() => setIsTaskViewOpen(false)}
                />
                {isMobile && (
                  <div
                    className={`floating-taskbar-btn ${isDraggingFloatingBtn ? 'dragging' : ''}`}
                    style={{
                      left: floatingBtnPos.x,
                      top: floatingBtnPos.y,
                    }}
                    onMouseDown={handleFloatingBtnMouseDown}
                    onTouchStart={handleFloatingBtnTouchStart}
                    onClick={handleFloatingBtnClick}
                    title="Show Start Menu"
                  >
                    <FaWindows size={24} />
                  </div>
                )}

                {/* Fullscreen Restore Button */}
                {!isFullscreen && (
                  <div
                    className="fullscreen-restore-btn"
                    onClick={toggleFullScreen}
                    title="Enter Fullscreen"
                  >
                    <FaExpand size={30} />
                  </div>
                )}

              </div>
            </RecycleBinProvider>
          </RecentFilesProvider>
        </NotificationProvider>
      </FileSyncProvider >
    </SettingsProvider>
  );
}

export default App;
