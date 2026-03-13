import React, { useState, useRef, useEffect } from 'react';
import { FaSync, FaFolder, FaVideo, FaWifi, FaExclamationTriangle } from 'react-icons/fa';
import { useFileSync } from '../contexts/FileSyncContext';
import './RefreshButton.css';

const RefreshButton = ({ onRefreshExplorer, onRefreshVideoPlayer }) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const buttonRef = useRef(null);
    const menuRef = useRef(null);
    const { isConnected, lastUpdate } = useFileSync();

    const handleRefresh = async (type = 'all') => {
        setIsLoading(true);
        try {
            if (type === 'explorer' || type === 'all') {
                await onRefreshExplorer();
            }
            if (type === 'video' || type === 'all') {
                await onRefreshVideoPlayer();
            }
        } catch (error) {
            console.error('Error during refresh:', error);
        } finally {
            setIsLoading(false);
            setShowMenu(false);
        }
    };

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (buttonRef.current && !buttonRef.current.contains(event.target) &&
                menuRef.current && !menuRef.current.contains(event.target)) {
                setShowMenu(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <>
        <button
            ref={buttonRef}
            className={`refresh-button ${isLoading ? 'loading' : ''} ${isHovered ? 'hovered' : ''} ${isConnected ? 'connected' : 'disconnected'}`}
            onClick={() => setShowMenu(!showMenu)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            disabled={isLoading}
            title={`Refresh directories and video player ${isConnected ? '(Live Sync)' : '(Offline)'}`}
        >
                {isConnected ? (
                    <FaWifi className={isLoading ? 'spinning' : ''} />
                ) : (
                    <FaExclamationTriangle />
                )}
                {isHovered && <span className="button-label">{isConnected ? 'Live Sync' : 'Offline'}</span>}
            </button>

            {showMenu && (
                <div
                    ref={menuRef}
                    className="refresh-menu"
                    style={{
                        position: 'fixed',
                        bottom: '80px',
                        right: '20px',
                        background: 'rgba(255, 255, 255, 0.95)',
                        backdropFilter: 'blur(10px)',
                        borderRadius: '8px',
                        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                        padding: '8px 0',
                        minWidth: '200px',
                        zIndex: 10001,
                    }}
                >
                    <div
                        className="menu-item"
                        onClick={() => handleRefresh('all')}
                        style={{
                            padding: '10px 16px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontSize: '14px',
                            color: '#333',
                        }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                    >
                        <FaSync color="#0078d4" />
                        <span>Refresh All</span>
                    </div>
                    <div
                        className="menu-item"
                        onClick={() => handleRefresh('explorer')}
                        style={{
                            padding: '10px 16px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontSize: '14px',
                            color: '#333',
                        }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                    >
                        <FaFolder color="#e8b339" />
                        <span>Refresh File Explorer</span>
                    </div>
                    <div
                        className="menu-item"
                        onClick={() => handleRefresh('video')}
                        style={{
                            padding: '10px 16px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontSize: '14px',
                            color: '#333',
                        }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                    >
                        <FaVideo color="#a32f2f" />
                        <span>Refresh Video Library</span>
                    </div>
                </div>
            )}
        </>
    );
};

export default RefreshButton;