import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { FaPlay, FaPause, FaStepForward, FaStepBackward, FaVolumeUp, FaVideo, FaList, FaRetweet, FaSync, FaIndent, FaOutdent } from 'react-icons/fa';
import Window from './Window';
import { useFileSync } from '../contexts/FileSyncContext';
import { useSettings } from '../contexts/SettingsContext';
import './VideoPlayer.css';

const VideoPlayer = forwardRef(({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown, onMaximizeChange }, ref) => {
    const [playlist, setPlaylist] = useState([]);
    const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isWindowMaximized, setIsWindowMaximized] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [loopMode, setLoopMode] = useState('none'); // 'none', 'all', 'one'
    const [showSidebar, setShowSidebar] = useState(true);

    // Zoom and Pan state
    const [zoomState, setZoomState] = useState({ scale: 1, x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);

    // Refs for stable gesture tracking
    const lastTouchDistance = useRef(0);
    const lastTouchCenter = useRef({ x: 0, y: 0 });
    const dragStart = useRef({ x: 0, y: 0 });
    const currentOffset = useRef({ x: 0, y: 0 });
    const videoRef = useRef(null);
    const containerRef = useRef(null);
    const { updateInfo, refreshTrigger } = useFileSync();
    const { volume } = useSettings();

    // Recursive function to find all videos
    const findAllVideos = async (dirPath) => {
        let videos = [];
        try {
            const response = await fetch(`/api/files?path=${encodeURIComponent(dirPath)}`);
            if (!response.ok) return [];

            const items = await response.json();

            for (const item of items) {
                if (item.type === 'folder') {
                    const subPath = item.path || (dirPath ? `${dirPath}/${item.name}` : item.name);
                    const subVideos = await findAllVideos(subPath);
                    videos = [...videos, ...subVideos];
                } else {
                    const ext = item.name.split('.').pop().toLowerCase();
                    if (['mp4', 'webm', 'ogg', 'mov', 'mkv'].includes(ext)) {
                        videos.push({
                            name: item.name,
                            path: item.path || (dirPath ? `${dirPath}/${item.name}` : item.name),
                            url: `/uploads/${(item.path || (dirPath ? `${dirPath}/${item.name}` : item.name)).split('/').map(p => encodeURIComponent(p)).join('/')}`
                        });
                    }
                }
            }
        } catch (error) {
            console.error("Error scanning for videos:", error);
        }
        return videos;
    };

    useEffect(() => {
        if (isOpen && playlist.length === 0) {
            setIsLoading(true);
            findAllVideos('').then(videos => {
                setPlaylist(videos);
                setIsLoading(false);
                // Auto-play if loop is active and we have videos
                if (videos.length > 0 && loopMode !== 'none') {
                    setCurrentVideoIndex(0);
                    setIsPlaying(true);
                }
            });
        }
    }, [isOpen]);

    const refreshLibrary = async () => {
        setIsLoading(true);
        const videos = await findAllVideos('');
        setPlaylist(videos);
        setIsLoading(false);
    };

    useEffect(() => {
        if (isOpen && updateInfo && refreshTrigger) {
            const isVideoFile = updateInfo.item?.name &&
                ['mp4', 'webm', 'ogg', 'mov', 'mkv'].includes(
                    updateInfo.item.name.split('.').pop()?.toLowerCase()
                );

            const isVideoInDirectory = updateInfo.item?.type === 'file' &&
                updateInfo.item?.path?.toLowerCase().includes('videos');

            if (updateInfo.type === 'file_uploaded' && isVideoFile) {
                refreshLibrary();
            } else if (updateInfo.type === 'file_modified' && isVideoFile) {
                refreshLibrary();
            } else if (updateInfo.type === 'item_deleted' && isVideoFile) {
                refreshLibrary();
            } else if (isVideoInDirectory) {
                refreshLibrary();
            }
        }
    }, [refreshTrigger, isOpen]);

    useImperativeHandle(ref, () => ({
        refresh: refreshLibrary
    }));

    useEffect(() => {
        if (videoRef.current) {
            if (isPlaying) videoRef.current.play().catch(e => console.error(e));
            else videoRef.current.pause();
        }
    }, [isPlaying, currentVideoIndex]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.volume = volume / 100;
        }
    }, [volume]);

    const handlePlayPause = () => {
        setIsPlaying(!isPlaying);
    };

    // Auto-hide sidebar when loop mode is first activated (Focus Mode)
    // We moved the logic to toggleLoopMode for better manual control persistence

    const playVideo = (index) => {
        setCurrentVideoIndex(index);
        setIsPlaying(true);
    };

    const nextVideo = () => {
        if (currentVideoIndex < playlist.length - 1) {
            setCurrentVideoIndex(currentVideoIndex + 1);
        } else if (loopMode === 'all') {
            setCurrentVideoIndex(0);
        }
    };

    const prevVideo = () => {
        if (currentVideoIndex > 0) {
            setCurrentVideoIndex(currentVideoIndex - 1);
        } else if (loopMode === 'all') {
            setCurrentVideoIndex(playlist.length - 1);
        }
    };

    const toggleLoopMode = () => {
        setLoopMode(prev => {
            const nextMode = prev === 'none' ? 'all' : prev === 'all' ? 'one' : 'none';
            // Trigger playback if enabling loop and nothing is playing
            if (nextMode !== 'none' && !isPlaying && playlist.length > 0) {
                setIsPlaying(true);
            }
            // Auto-hide sidebar ONLY when first entering loop mode from 'none'
            if (prev === 'none' && nextMode !== 'none') {
                setShowSidebar(false);
            }
            return nextMode;
        });
    };

    const toggleSidebar = () => {
        setShowSidebar(!showSidebar);
    };

    const handleVideoEnded = () => {
        if (loopMode === 'one') {
            if (videoRef.current) {
                videoRef.current.currentTime = 0;
                videoRef.current.play();
            }
        } else {
            nextVideo();
        }
    };

    // --- Zoom and Pan Logic ---

    const handleTouchStart = (e) => {
        if (e.touches.length === 2) {
            // Pinch start
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            lastTouchDistance.current = dist;
            setIsDragging(false);
        } else if (e.touches.length === 1 && zoomState.scale > 1) {
            // Pan start
            setIsDragging(true);
            dragStart.current = {
                x: e.touches[0].clientX - zoomState.x,
                y: e.touches[0].clientY - zoomState.y
            };
        }
    };

    const handleTouchMove = (e) => {
        if (e.touches.length === 2) {
            // Pinch move
            const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );

            const delta = dist / lastTouchDistance.current;
            const newScale = Math.min(Math.max(1, zoomState.scale * delta), 5);

            setZoomState(prev => ({
                ...prev,
                scale: newScale
            }));
            lastTouchDistance.current = dist;

            if (e.cancelable) e.preventDefault();
        } else if (e.touches.length === 1 && isDragging && zoomState.scale > 1) {
            // Pan move
            const newX = e.touches[0].clientX - dragStart.current.x;
            const newY = e.touches[0].clientY - dragStart.current.y;

            setZoomState(prev => ({
                ...prev,
                x: newX,
                y: newY
            }));
            if (e.cancelable) e.preventDefault();
        }
    };

    const handleTouchEnd = () => {
        setIsDragging(false);
        lastTouchDistance.current = 0;
    };

    const handleWheel = (e) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newScale = Math.min(Math.max(1, zoomState.scale * delta), 5);

            setZoomState(prev => ({
                ...prev,
                scale: newScale,
                // Reset offset if zoom is 1
                x: newScale === 1 ? 0 : prev.x,
                y: newScale === 1 ? 0 : prev.y
            }));
        }
    };

    const resetZoom = () => {
        setZoomState({ scale: 1, x: 0, y: 0 });
    };

    const currentVideo = playlist[currentVideoIndex];

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            title="Video Player"
            icon={<FaVideo color="#a32f2f" />}
            defaultWidth={800}
            defaultHeight={500}
            minWidth={300}
            minHeight={400}
            resizable={true}
            onStartClick={onStartClick}
            onMaximizeChange={(val) => {
                setIsWindowMaximized(val);
                if (onMaximizeChange) onMaximizeChange(val);
            }}
            className="video-player-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className={`video-player-container ${isWindowMaximized ? 'maximized' : ''} ${!showSidebar ? 'sidebar-hidden' : ''}`}>
                <div
                    className="main-video-area"
                    ref={containerRef}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onWheel={handleWheel}
                    onMouseDown={(e) => {
                        if (zoomState.scale > 1) {
                            setIsDragging(true);
                            dragStart.current = {
                                x: e.clientX - zoomState.x,
                                y: e.clientY - zoomState.y
                            };
                        }
                    }}
                    onMouseMove={(e) => {
                        if (isDragging && zoomState.scale > 1) {
                            setZoomState(prev => ({
                                ...prev,
                                x: e.clientX - dragStart.current.x,
                                y: e.clientY - dragStart.current.y
                            }));
                        }
                    }}
                    onMouseUp={() => setIsDragging(false)}
                    onMouseLeave={() => setIsDragging(false)}
                >
                    <button
                        className="sidebar-toggle-btn"
                        onClick={toggleSidebar}
                        title={showSidebar ? "Ocultar lista" : "Mostrar lista"}
                    >
                        {showSidebar ? <FaIndent /> : <FaOutdent />}
                    </button>

                    {zoomState.scale > 1 && (
                        <button className="reset-zoom-btn" onClick={resetZoom} title="Reset Zoom">
                            <FaSync /> Reset Zoom
                        </button>
                    )}

                    {isLoading ? (
                        <div className="loading-state">Scanning library...</div>
                    ) : playlist.length > 0 && currentVideo ? (
                        <video
                            ref={videoRef}
                            src={currentVideo.url}
                            className="main-video"
                            style={{
                                transform: `translate(${zoomState.x}px, ${zoomState.y}px) scale(${zoomState.scale})`,
                                transformOrigin: 'center',
                                transition: isDragging ? 'none' : 'transform 0.1s ease-out'
                            }}
                            controls={zoomState.scale === 1}
                            autoPlay={loopMode !== 'none'}
                            onEnded={handleVideoEnded}
                            onPlay={() => setIsPlaying(true)}
                            onPause={() => setIsPlaying(false)}
                        />
                    ) : (
                        <div className="empty-state">No videos found.</div>
                    )}
                </div>

                {!isWindowMaximized && showSidebar && (
                    <div className="video-sidebar">
                        <div className="sidebar-header">
                            <div className="header-left">
                                <FaList /> Library ({playlist.length})
                            </div>
                            <button
                                className={`loop-toggle-btn mode-${loopMode}`}
                                onClick={toggleLoopMode}
                                title={loopMode === 'none' ? 'Bucle desactivado' : loopMode === 'all' ? 'Repetir todos' : 'Repetir uno'}
                            >
                                {loopMode === 'one' ? <FaSync /> : <FaRetweet />}
                                {loopMode !== 'none' && <span className="mode-badge">{loopMode === 'all' ? 'All' : '1'}</span>}
                            </button>
                        </div>
                        <div className="playlist-items">
                            {playlist.map((video, idx) => (
                                <div
                                    key={idx}
                                    className={`playlist-item ${idx === currentVideoIndex ? 'active' : ''}`}
                                    onClick={() => playVideo(idx)}
                                >
                                    <div className="item-icon"><FaVideo /></div>
                                    <div className="item-info">
                                        <div className="item-name">{video.name}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </Window>
    );
});

VideoPlayer.displayName = 'VideoPlayer';

export default VideoPlayer;
