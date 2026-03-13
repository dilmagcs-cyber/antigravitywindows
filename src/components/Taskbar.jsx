import React, { useState, useEffect, useRef } from 'react';
import { FaWindows, FaSearch, FaRegCommentDots, FaEdge, FaFolder, FaStore, FaCamera, FaCalculator, FaVideo, FaWifi, FaExclamationTriangle, FaSync, FaTerminal, FaCalendarAlt, FaPhone, FaGlobe, FaPencilAlt, FaMapMarkedAlt } from 'react-icons/fa';
import { IoIosWifi, IoIosBatteryFull, IoIosBatteryDead, IoMdVolumeHigh } from 'react-icons/io';
import { BsChevronUp, BsThreeDotsVertical } from 'react-icons/bs';
import { useFileSync } from '../contexts/FileSyncContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useSettings } from '../contexts/SettingsContext';
import './Taskbar.css';

const Taskbar = ({ onStartClick, isStartOpen, onTaskViewClick, onExplorerClick, isExplorerOpen, onChatClick, isChatOpen, onCameraClick, isCameraOpen, onCalculatorClick, isCalculatorOpen, onVideoPlayerClick, isVideoPlayerOpen, onNotificationCenterClick, isNotificationCenterOpen, onNotepadClick, isNotepadOpen, onCalendarClick, isCalendarOpen, onCallWindowClick, isCallWindowOpen, isBrowserSearchOpen, onBrowserSearchClick, onPaintClick, isPaintOpen, onMapClick, isMapOpen, onRefreshExplorer, onRefreshVideoPlayer }) => {
    const [time, setTime] = useState(new Date());
    const [showSyncMenu, setShowSyncMenu] = useState(false);
    const [showVolumeMenu, setShowVolumeMenu] = useState(false);
    const [showWifiTooltip, setShowWifiTooltip] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [batteryLevel, setBatteryLevel] = useState(1);
    const [isCharging, setIsCharging] = useState(false);
    const { volume, setVolume } = useSettings();
    const syncMenuRef = useRef(null);
    const volumeMenuRef = useRef(null);
    const { isConnected } = useFileSync();
    const { unreadCount } = useNotifications();

    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        let battery;
        const updateBatteryStatus = () => {
            if (battery) {
                setBatteryLevel(battery.level);
                setIsCharging(battery.charging);
            }
        };

        if ('getBattery' in navigator) {
            navigator.getBattery().then(bat => {
                battery = bat;
                updateBatteryStatus();
                bat.addEventListener('levelchange', updateBatteryStatus);
                bat.addEventListener('chargingchange', updateBatteryStatus);
            });
        }

        return () => {
            if (battery) {
                battery.removeEventListener('levelchange', updateBatteryStatus);
                battery.removeEventListener('chargingchange', updateBatteryStatus);
            }
        };
    }, []);

    // Close menus when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            // Sync Menu
            if (syncMenuRef.current && !syncMenuRef.current.contains(event.target) &&
                !event.target.closest('.sync-icon-container')) {
                setShowSyncMenu(false);
            }
            // Volume Menu
            if (volumeMenuRef.current && !volumeMenuRef.current.contains(event.target) &&
                !event.target.closest('.tray-group')) {
                setShowVolumeMenu(false);
            }
        };

        if (showSyncMenu || showVolumeMenu) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [showSyncMenu, showVolumeMenu]);

    const handleRefresh = async (type = 'all') => {
        setIsRefreshing(true);
        try {
            if (type === 'explorer' || type === 'all') {
                await onRefreshExplorer?.();
            }
            if (type === 'video' || type === 'all') {
                await onRefreshVideoPlayer?.();
            }
        } catch (error) {
            console.error('Error during refresh:', error);
        } finally {
            setIsRefreshing(false);
            setShowSyncMenu(false);
        }
    };

    const formatTime = (date) => {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (date) => {
        return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    };

    return (
        <div className="taskbar" style={{ zIndex: isStartOpen ? 2000 : 50 }}>
            <div className="taskbar-center">
                <div
                    className={`taskbar-icon start-btn ${isStartOpen ? 'active' : ''}`}
                    onClick={onStartClick}
                    title="Start"
                >
                    <FaWindows size={20} color="#0078d4" />
                </div>
                <div className="taskbar-icon" title="Search">
                    <FaSearch size={18} />
                </div>
                <div className="taskbar-icon" title="Task View" onClick={onTaskViewClick}>
                    <div className="task-view-icon"></div>
                </div>
                {isChatOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onChatClick}
                        title="Chat"
                    >
                        <FaRegCommentDots size={20} />
                    </div>
                )}
                {isExplorerOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onExplorerClick}
                        title="File Explorer"
                    >
                        <FaFolder size={20} color="#e8b339" />
                    </div>
                )}
                {isCameraOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onCameraClick}
                        title="Camera"
                    >
                        <FaCamera size={20} color="#4CAF50" />
                    </div>
                )}
                {isCalculatorOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onCalculatorClick}
                        title="Calculator"
                    >
                        <FaCalculator size={20} color="#0078d4" />
                    </div>
                )}
                {isCalendarOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onCalendarClick}
                        title="Calendar"
                    >
                        <FaCalendarAlt size={20} color="#0078d4" />
                    </div>
                )}
                {isVideoPlayerOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onVideoPlayerClick}
                        title="Video Player"
                    >
                        <FaVideo size={20} color="#a32f2f" />
                    </div>
                )}
                {isNotepadOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onNotepadClick}
                        title="Bloc de notas"
                    >
                        <FaTerminal size={20} color="#f1c40f" />
                    </div>
                )}
                {isNotificationCenterOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onNotificationCenterClick}
                        title="Log de Sistema"
                    >
                        <FaTerminal size={18} color="var(--text-color)" />
                        {unreadCount > 0 && (
                            <div className="taskbar-badge">{unreadCount}</div>
                        )}
                    </div>
                )}
                {isCallWindowOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onCallWindowClick}
                        title="Llamada en curso"
                    >
                        <FaPhone size={18} color="#107c10" />
                    </div>
                )}
                {isBrowserSearchOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onBrowserSearchClick}
                        title="Browser"
                    >
                        <FaGlobe size={20} color="#4285F4" />
                    </div>
                )}
                {isPaintOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onPaintClick}
                        title="Paint"
                    >
                        <FaPencilAlt size={20} color="#ff6b6b" />
                    </div>
                )}
                {isMapOpen && (
                    <div
                        className="taskbar-icon active-app"
                        onClick={onMapClick}
                        title="World Map"
                    >
                        <FaMapMarkedAlt size={20} color="#4CAF50" />
                    </div>
                )}
            </div>

            <div className="taskbar-right">
                <div className="tray-icon" title="Show hidden icons">
                    <BsChevronUp size={12} />
                </div>
                <div
                    className={`tray-group ${showVolumeMenu ? 'active' : ''}`}
                    onClick={() => setShowVolumeMenu(!showVolumeMenu)}
                    title="Configuraciones rápidas"
                >
                    <div className="tray-icons-inner">
                        <div
                            className="tray-sub-icon-wrapper"
                            onMouseEnter={() => setShowWifiTooltip(true)}
                            onMouseLeave={() => setShowWifiTooltip(false)}
                            onTouchStart={() => {
                                setShowWifiTooltip(true);
                                setTimeout(() => setShowWifiTooltip(false), 3000);
                            }}
                        >
                            <IoIosWifi size={18} />
                        </div>
                        <IoMdVolumeHigh size={18} />
                        <div
                            className="battery-indicator"
                            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
                        >
                            {batteryLevel > 0.2 || isCharging ? (
                                <IoIosBatteryFull size={18} color={isCharging ? '#4CAF50' : 'inherit'} />
                            ) : (
                                <IoIosBatteryDead size={18} color="#f44336" />
                            )}
                            <span style={{ fontSize: '11px', cursor: 'default' }}>
                                {Math.round(batteryLevel * 100)}%
                            </span>
                        </div>
                    </div>
                </div>

                <div
                    className={`sync-tray-item independent ${isConnected ? 'connected' : 'disconnected'}`}
                    title={isConnected ? 'Sincronizado' : 'Error de sincronización'}
                >
                    {isConnected ? (
                        <FaSync size={12} className={isRefreshing ? 'spinning' : ''} />
                    ) : (
                        <FaExclamationTriangle size={14} />
                    )}
                    <div
                        className={`sync-options-trigger ${showSyncMenu ? 'active' : ''}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowSyncMenu(!showSyncMenu);
                        }}
                        title="Opciones de sincronización"
                    >
                        <BsThreeDotsVertical size={14} />
                    </div>
                </div>

                {/* Wifi Info Tooltip */}
                {showWifiTooltip && (
                    <div className="network-info-tooltip">
                        <div className="tooltip-header">
                            <FaWifi size={14} />
                            <span>Información de Red</span>
                        </div>
                        <div className="tooltip-body">
                            <div className="info-row">
                                <span className="info-label">SSID:</span>
                                <span className="info-value">Antigravity_Fiber_5G</span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Señal:</span>
                                <span className="info-value">98% (Excelente)</span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Velocidad:</span>
                                <span className="info-value">1.2 Gbps</span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">IP:</span>
                                <span className="info-value">192.168.1.42</span>
                            </div>
                            <div className="info-row status">
                                <span className="info-label">Estado:</span>
                                <span className={`info-value ${isConnected ? 'online' : 'offline'}`}>
                                    {isConnected ? 'Conectado' : 'Desconectado'}
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Volume & Quick Settings Menu */}
                {showVolumeMenu && (
                    <div ref={volumeMenuRef} className="volume-menu">
                        <div className="volume-menu-header">
                            <span>Configuraciones rápidas</span>
                        </div>

                        <div className="quick-settings-grid">
                            <div className="qs-item active">
                                <div className="qs-icon">
                                    <IoIosWifi size={18} />
                                </div>
                                <span className="qs-label">Wifi</span>
                            </div>
                            <div
                                className={`qs-item ${isConnected ? 'active' : ''}`}
                                onClick={() => {
                                    setShowSyncMenu(!showSyncMenu);
                                    setShowVolumeMenu(false);
                                }}
                            >
                                <div className="qs-icon">
                                    <FaSync size={16} />
                                </div>
                                <span className="qs-label">Sync</span>
                            </div>
                            <div className="qs-item active">
                                <div className="qs-icon">
                                    {isCharging ? <IoIosBatteryFull size={18} /> : <IoIosBatteryFull size={18} />}
                                </div>
                                <span className="qs-label">Batería</span>
                            </div>
                        </div>

                        <div className="volume-control-section">
                            <div className="volume-icon-container">
                                <IoMdVolumeHigh size={20} />
                            </div>
                            <div className="volume-slider-container">
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={volume}
                                    onChange={(e) => setVolume(e.target.value)}
                                    className="volume-slider"
                                />
                            </div>
                            <span className="volume-percentage">{volume}%</span>
                        </div>

                        <div className="volume-menu-footer">
                            <div className="footer-status">
                                <span className="status-label">Batería:</span>
                                <span className="status-value">{Math.round(batteryLevel * 100)}% {isCharging ? '(Cargando)' : ''}</span>
                            </div>
                        </div>
                    </div>
                )}


                {/* Sync Menu */}
                {showSyncMenu && (
                    <div
                        ref={syncMenuRef}
                        className="sync-menu"
                    >
                        <div
                            className="sync-menu-item"
                            onClick={() => handleRefresh('all')}
                        >
                            <FaSync size={14} />
                            <span>Refresh All</span>
                        </div>
                        <div
                            className="sync-menu-item"
                            onClick={() => handleRefresh('explorer')}
                        >
                            <FaFolder size={14} />
                            <span>Refresh File Explorer</span>
                        </div>
                        <div
                            className="sync-menu-item"
                            onClick={() => handleRefresh('video')}
                        >
                            <FaVideo size={14} />
                            <span>Refresh Video Library</span>
                        </div>
                        <div className="sync-menu-divider"></div>
                        <div className="sync-menu-item status-item">
                            <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
                            <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
                        </div>
                    </div>
                )}

                <div className="tray-clock">
                    <div className="time">{formatTime(time)}</div>
                    <div className="date">{formatDate(time)}</div>
                </div>
                <div className="show-desktop-line"></div>
            </div>
        </div>
    );
};

export default Taskbar;
