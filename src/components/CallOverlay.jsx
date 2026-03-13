import React, { useState, useEffect } from 'react';
import { FaPhone, FaPhoneSlash, FaMicrophone, FaMicrophoneSlash, FaVideo, FaVideoSlash, FaRedo } from 'react-icons/fa';
import './CallOverlay.css';

const CallOverlay = ({
    partnerName, status, onAccept, onReject, onHangUp,
    localVideoRef, remoteVideoSrc, isVideoEnabled,
    onToggleVideo, compression, onCompressionChange,
    isRemoteVideoAccepted, onAcceptRemoteVideo, onVideoRetry,
    isLocalVideoTransmitting, onStartTransmitting,
    partnerVideoRequested, onInvitePartnerVideo, isPartnerCameraReady,
    isMuted, onToggleMute,
    videoQuality, onVideoQualityChange
}) => {
    const [timer, setTimer] = useState(0);

    useEffect(() => {
        let interval;
        if (status === 'active') {
            interval = setInterval(() => {
                setTimer(prev => prev + 1);
            }, 1000);
        } else {
            setTimer(0);
        }
        return () => clearInterval(interval);
    }, [status]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const getQualityLabel = (c) => {
        if (c < 0.3) return 'Baja (Económica)';
        if (c < 0.7) return 'Media (Estándar)';
        return 'Alta (Premium)';
    };

    const [pipPosition, setPipPosition] = useState(null); // { x, y } or null
    const [isDraggingPip, setIsDraggingPip] = useState(false);
    const pipDragRef = React.useRef({ startX: 0, startY: 0, initialLeft: 0, initialTop: 0 });
    const videoContainerRef = React.useRef(null);
    const pipRef = React.useRef(null);

    const handlePipMouseDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);

        if (!pipRef.current || !videoContainerRef.current) return;

        const pipRect = pipRef.current.getBoundingClientRect();
        const containerRect = videoContainerRef.current.getBoundingClientRect();

        setIsDraggingPip(true);
        pipDragRef.current = {
            startX: clientX,
            startY: clientY,
            initialLeft: pipRect.left - containerRect.left,
            initialTop: pipRect.top - containerRect.top
        };
    };

    const handlePipMouseMove = (e) => {
        if (!isDraggingPip || !pipRef.current || !videoContainerRef.current) return;

        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);

        const deltaX = clientX - pipDragRef.current.startX;
        const deltaY = clientY - pipDragRef.current.startY;

        let newLeft = pipDragRef.current.initialLeft + deltaX;
        let newTop = pipDragRef.current.initialTop + deltaY;

        // Boundaries
        const containerRect = videoContainerRef.current.getBoundingClientRect();
        const pipRect = pipRef.current.getBoundingClientRect();

        const maxLeft = containerRect.width - pipRect.width;
        const maxTop = containerRect.height - pipRect.height;

        newLeft = Math.max(0, Math.min(newLeft, maxLeft));
        newTop = Math.max(0, Math.min(newTop, maxTop));

        setPipPosition({ x: newLeft, y: newTop });
    };

    const handlePipMouseUp = () => {
        setIsDraggingPip(false);
    };

    useEffect(() => {
        if (isDraggingPip) {
            window.addEventListener('mousemove', handlePipMouseMove);
            window.addEventListener('mouseup', handlePipMouseUp);
            window.addEventListener('touchmove', handlePipMouseMove, { passive: false });
            window.addEventListener('touchend', handlePipMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handlePipMouseMove);
            window.removeEventListener('mouseup', handlePipMouseUp);
            window.removeEventListener('touchmove', handlePipMouseMove);
            window.removeEventListener('touchend', handlePipMouseUp);
        };
    }, [isDraggingPip]);

    return (
        <div className="call-overlay-container">
            <div className={`call-card ${remoteVideoSrc || isVideoEnabled ? 'has-video' : ''}`}>
                {partnerVideoRequested && !isVideoEnabled && (
                    <div className="video-invite-prompt">
                        <div className="invite-content">
                            <FaVideo className="invite-icon" />
                            <span>{partnerName} solicita ver tu cámara</span>
                        </div>
                    </div>
                )}

                <div className="video-main-display">
                    {(isVideoEnabled || remoteVideoSrc || isPartnerCameraReady) ? (
                        <div className="video-container" ref={videoContainerRef}>
                            {/* 1. Main Video Area: Remote Partner or Step-by-Step setup */}
                            <div className="remote-view-area">
                                {remoteVideoSrc || isPartnerCameraReady ? (
                                    isRemoteVideoAccepted ? (
                                        remoteVideoSrc ? (
                                            <img
                                                src={remoteVideoSrc}
                                                alt="Remote"
                                                className={`remote-video ${compression <= 0.7 ? 'sharpen-filter' : ''}`}
                                            />
                                        ) : (
                                            <div className="no-video-placeholder">
                                                <div className="pulsing-circle"></div>
                                                <span className="waiting-text">Conectando video remoto...</span>
                                                <button className="video-setup-btn secondary" onClick={onVideoRetry}>
                                                    <FaRedo /> Reintentar
                                                </button>
                                            </div>
                                        )
                                    ) : (
                                        <div className="video-step-card">
                                            <FaVideo className="step-icon" />
                                            <h3>{partnerName} ha encendido su cámara</h3>
                                            <p>¿Quieres ver su transmisión?</p>
                                            <button className="video-setup-btn primary" onClick={onAcceptRemoteVideo}>
                                                Aceptar Video
                                            </button>
                                        </div>
                                    )
                                ) : (
                                    <div className="no-video-placeholder">
                                        <div className="pulsing-circle"></div>
                                        <span className="waiting-text">
                                            {status === 'active' ? 'Esperando video del compañero...' : 'Vista de llamada'}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* 2. Step-by-Step Camera Setup Overlay */}
                            {!isLocalVideoTransmitting && isVideoEnabled && (
                                <div className="video-setup-overlay">
                                    <div className="setup-workflow-card">
                                        <div className="setup-preview-container">
                                            <video
                                                ref={localVideoRef}
                                                autoPlay
                                                muted
                                                playsInline
                                                className={`setup-preview-video ${compression <= 0.7 ? 'sharpen-filter' : ''}`}
                                            />
                                            <div className="preview-label">Vista Previa Local</div>
                                        </div>
                                        <div className="setup-actions">
                                            <h3>Cámara Activada</h3>
                                            <p>Ahora puedes compartirla con {partnerName}</p>
                                            <div className="setup-buttons">
                                                <button className="video-setup-btn primary large" onClick={onStartTransmitting}>
                                                    Compartir Mi Cámara
                                                </button>
                                                <button className="video-setup-btn text" onClick={onToggleVideo}>
                                                    Apagar Cámara
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 3. Small Local PIP (Hidden during setup, shown when active) */}
                            {isLocalVideoTransmitting && (
                                <div
                                    className="local-video-pip"
                                    ref={pipRef}
                                    style={pipPosition ? {
                                        left: pipPosition.x,
                                        top: pipPosition.y,
                                        bottom: 'auto',
                                        right: 'auto',
                                        transform: 'none' // Reset any transform aimed at centering if existing
                                    } : {}}
                                    onMouseDown={handlePipMouseDown}
                                    onTouchStart={handlePipMouseDown}
                                >
                                    <video
                                        ref={localVideoRef}
                                        autoPlay
                                        muted
                                        playsInline
                                        className={`pip-video ${compression <= 0.7 ? 'sharpen-filter' : ''}`}
                                    />
                                    <div className="pip-status">Transmitiendo</div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="call-info-display">
                            <div className="call-avatar">
                                {partnerName ? partnerName[0].toUpperCase() : 'U'}
                            </div>
                            <h3 className="partner-name">{partnerName}</h3>
                            <p className="call-status-text">
                                {status === 'ringing' && 'Llamando...'}
                                {status === 'incoming' && 'Llamada entrante'}
                                {status === 'active' && formatTime(timer)}
                            </p>
                        </div>
                    )}
                </div>

                {/* Unified Footer Controls */}
                <div className="call-footer-bar">
                    {status === 'active' && isVideoEnabled && isLocalVideoTransmitting && (
                        <div className="footer-quality-container">
                            <div className="footer-quality">
                                <span className="quality-label">{getQualityLabel(compression)}</span>
                                <input
                                    type="range" min="0.1" max="1.0" step="0.1"
                                    value={compression}
                                    onChange={(e) => onCompressionChange(parseFloat(e.target.value))}
                                    className="compression-slider"
                                    title="Resolución (Tamaño)"
                                />
                            </div>
                            {/* Secondary Slider for Bitrate Quality (only if Resolution is Low/Med) */}
                            {compression <= 0.7 && videoQuality !== undefined && (
                                <div className="footer-quality secondary">
                                    <span className="quality-label">Calidad Bits: {Math.round(videoQuality * 100)}%</span>
                                    <input
                                        type="range" min="0.1" max="1.0" step="0.1"
                                        value={videoQuality}
                                        onChange={(e) => onVideoQualityChange(parseFloat(e.target.value))}
                                        className="compression-slider"
                                        title="Calidad JPEG (Bitrate)"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    <div className="call-action-buttons">
                        {status === 'incoming' ? (
                            <>
                                <button className="call-btn accept" onClick={onAccept} title="Aceptar">
                                    <FaPhone />
                                </button>
                                <button className="call-btn reject" onClick={onReject} title="Rechazar">
                                    <FaPhoneSlash />
                                </button>
                            </>
                        ) : (
                            <>
                                {status === 'active' && (
                                    <button
                                        className={`call-btn secondary ${isMuted ? 'active' : ''}`}
                                        onClick={onToggleMute}
                                        title={isMuted ? "Activar Micrófono" : "Silenciar"}
                                    >
                                        {isMuted ? <FaMicrophoneSlash /> : <FaMicrophone />}
                                    </button>
                                )}
                                <button
                                    className={`call-btn video-toggle ${isVideoEnabled ? 'active' : ''}`}
                                    onClick={onToggleVideo}
                                    title={isVideoEnabled ? "Apagar Cámara" : "Iniciar Cámara"}
                                >
                                    {isVideoEnabled ? <FaVideo /> : <FaVideoSlash />}
                                </button>
                                {isVideoEnabled && (
                                    <button className="call-btn secondary" onClick={onVideoRetry} title="Reintentar Video">
                                        <FaRedo />
                                    </button>
                                )}
                                <button className="call-btn hangup" onClick={onHangUp} title="Colgar">
                                    <FaPhoneSlash />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CallOverlay;
