import React, { useState, useEffect, useRef } from 'react';
import { FaWifi, FaExclamationTriangle, FaLink, FaUnlink } from 'react-icons/fa';
import { useFileSync } from '../contexts/FileSyncContext';
import './ConnectionIcon.css';

const ConnectionIcon = () => {
    const { isConnected } = useFileSync();
    const [position, setPosition] = useState({ x: 50, y: 50 });
    const [isDragging, setIsDragging] = useState(false);
    const [isVisible, setIsVisible] = useState(true);
    const [isMinimized, setIsMinimized] = useState(false);
    const [showTooltip, setShowTooltip] = useState(false);
    const dragRef = useRef(null);
    const dragOffset = useRef({ x: 0, y: 0 });
    const tooltipTimeoutRef = useRef(null);

    // Load saved position from localStorage
    useEffect(() => {
        const savedPosition = localStorage.getItem('connection-icon-position');
        if (savedPosition) {
            try {
                const pos = JSON.parse(savedPosition);
                // Ensure position is within viewport bounds
                const x = Math.max(0, Math.min(pos.x, window.innerWidth - 60));
                const y = Math.max(0, Math.min(pos.y, window.innerHeight - 60));
                setPosition({ x, y });
            } catch (e) {
                console.error('Error loading position:', e);
            }
        }

        // Load visibility state
        const savedVisibility = localStorage.getItem('connection-icon-visibility');
        if (savedVisibility !== null) {
            setIsVisible(savedVisibility === 'true');
        }

        const savedMinimized = localStorage.getItem('connection-icon-minimized');
        if (savedMinimized !== null) {
            setIsMinimized(savedMinimized === 'true');
        }
    }, []);

    // Save position to localStorage
    useEffect(() => {
        localStorage.setItem('connection-icon-position', JSON.stringify(position));
    }, [position]);

    // Save visibility state
    useEffect(() => {
        localStorage.setItem('connection-icon-visibility', isVisible.toString());
    }, [isVisible]);

    // Save minimized state
    useEffect(() => {
        localStorage.setItem('connection-icon-minimized', isMinimized.toString());
    }, [isMinimized]);

    const handleMouseDown = (e) => {
        e.preventDefault();
        e.stopPropagation();

        // Allow dragging with any button for maximum compatibility
        const rect = dragRef.current.getBoundingClientRect();
        dragOffset.current = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };

        setIsDragging(true);

        // Bring to front
        const icon = dragRef.current;
        if (icon) {
            icon.style.zIndex = '9999';
        }
    };

    const handleTouchStart = (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const rect = dragRef.current.getBoundingClientRect();
        dragOffset.current = {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };

        setIsDragging(true);

        // Bring to front
        const icon = dragRef.current;
        if (icon) {
            icon.style.zIndex = '9999';
        }
    };

    const handleMouseMove = (e) => {
        if (!isDragging) return;

        e.preventDefault(); // Prevent any default behavior during drag

        const newX = e.clientX - dragOffset.current.x;
        const newY = e.clientY - dragOffset.current.y;

        // Constrain to viewport bounds
        const maxX = window.innerWidth - (isMinimized ? 40 : 60);
        const maxY = window.innerHeight - (isMinimized ? 40 : 60);

        setPosition({
            x: Math.max(0, Math.min(newX, maxX)),
            y: Math.max(0, Math.min(newY, maxY))
        });
    };

    const handleTouchMove = (e) => {
        if (!isDragging) return;

        const touch = e.touches[0];
        const newX = touch.clientX - dragOffset.current.x;
        const newY = touch.clientY - dragOffset.current.y;

        const maxX = window.innerWidth - (isMinimized ? 40 : 60);
        const maxY = window.innerHeight - (isMinimized ? 40 : 60);

        setPosition({
            x: Math.max(0, Math.min(newX, maxX)),
            y: Math.max(0, Math.min(newY, maxY))
        });

        // Always prevent scrolling while dragging
        if (e.cancelable) {
            e.preventDefault();
        }
    };

    const handleMouseUp = (e) => {
        if (isDragging) {
            setIsDragging(false);

            // Reset z-index after a short delay
            setTimeout(() => {
                if (dragRef.current) {
                    dragRef.current.style.zIndex = '';
                }
            }, 100);
        }
    };

    const handleTouchEnd = (e) => {
        if (isDragging) {
            setIsDragging(false);

            setTimeout(() => {
                if (dragRef.current) {
                    dragRef.current.style.zIndex = '';
                }
            }, 100);
        }

        // Clear tooltip on touch end after a delay
        tooltipTimeoutRef.current = setTimeout(() => {
            setShowTooltip(false);
        }, 3000);
    };

    const handleMouseEnter = () => {
        if (!isDragging) {
            setShowTooltip(true);
            if (tooltipTimeoutRef.current) {
                clearTimeout(tooltipTimeoutRef.current);
            }
        }
    };

    const handleMouseLeave = () => {
        setShowTooltip(false);
    };

    const handleDoubleClick = (e) => {
        // Only allow double click if not currently dragging
        if (!isDragging) {
            setIsMinimized(!isMinimized);
        }
    };

    const handleRightClick = (e) => {
        // Only allow right click if not currently dragging
        if (!isDragging) {
            e.preventDefault();
            e.stopPropagation();
        } else {
            // Prevent context menu during drag
            e.preventDefault();
            return;
        }

        // Create context menu
        const menu = document.createElement('div');
        menu.className = 'connection-icon-context-menu';
        menu.style.position = 'fixed';
        menu.style.left = `${e.clientX}px`;
        menu.style.top = `${e.clientY}px`;
        menu.style.background = 'rgba(255, 255, 255, 0.95)';
        menu.style.backdropFilter = 'blur(10px)';
        menu.style.borderRadius = '8px';
        menu.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.15)';
        menu.style.padding = '8px 0';
        menu.style.zIndex = '10000';
        menu.style.minWidth = '200px';

        menu.innerHTML = `
            <div class="menu-item" data-action="toggle-visibility">
                <span class="menu-icon">${isVisible ? '👁️' : '🙈'}</span>
                <span class="menu-text">${isVisible ? 'Ocultar' : 'Mostrar'}</span>
            </div>
            <div class="menu-item" data-action="toggle-minimize">
                <span class="menu-icon">${isMinimized ? '📱' : '📋'}</span>
                <span class="menu-text">${isMinimized ? 'Expandir' : 'Minimizar'}</span>
            </div>
            <hr style="margin: 8px 0; border: none; border-top: 1px solid #ddd;">
            <div class="menu-item" data-action="status">
                <span class="menu-icon">${isConnected ? '🟢' : '🔴'}</span>
                <span class="menu-text">${isConnected ? 'Conectado' : 'Desconectado'}</span>
            </div>
        `;

        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .connection-icon-context-menu .menu-item {
                padding: 10px 16px;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 12px;
                font-size: 14px;
                color: #333;
                transition: background-color 0.2s;
            }
            .connection-icon-context-menu .menu-item:hover {
                background-color: #f0f0f0;
            }
            .menu-icon {
                font-size: 16px;
                width: 20px;
                text-align: center;
            }
        `;
        document.head.appendChild(style);

        const handleMenuClick = (e) => {
            const action = e.target.closest('.menu-item')?.dataset.action;

            switch (action) {
                case 'toggle-visibility':
                    setIsVisible(!isVisible);
                    break;
                case 'toggle-minimize':
                    setIsMinimized(!isMinimized);
                    break;
                case 'status':
                    // Show status info
                    alert(`Estado: ${isConnected ? '✅ Conectado al servidor' : '❌ Desconectado del servidor'}`);
                    break;
            }

            // Cleanup
            document.body.removeChild(menu);
            document.head.removeChild(style);
            document.removeEventListener('click', handleMenuClick);
            document.removeEventListener('contextmenu', handleMenuClick);
        };

        const handleMenuClose = (e) => {
            if (!menu.contains(e.target)) {
                document.body.removeChild(menu);
                document.head.removeChild(style);
                document.removeEventListener('click', handleMenuClick);
                document.removeEventListener('contextmenu', handleMenuClose);
            }
        };

        setTimeout(() => {
            document.addEventListener('click', handleMenuClick);
            document.addEventListener('contextmenu', handleMenuClose);
        }, 100);

        document.body.appendChild(menu);
    };

    useEffect(() => {
        const handleGlobalMouseMove = (e) => handleMouseMove(e);
        const handleGlobalMouseUp = (e) => handleMouseUp(e);
        const handleGlobalTouchMove = (e) => handleTouchMove(e);
        const handleGlobalTouchEnd = (e) => handleTouchEnd(e);

        // Always add these event listeners to ensure dragging works anytime
        document.addEventListener('mousemove', handleGlobalMouseMove);
        document.addEventListener('mouseup', handleGlobalMouseUp);
        document.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
        document.addEventListener('touchend', handleGlobalTouchEnd);

        return () => {
            document.removeEventListener('mousemove', handleGlobalMouseMove);
            document.removeEventListener('mouseup', handleGlobalMouseUp);
            document.removeEventListener('touchmove', handleGlobalTouchMove);
            document.removeEventListener('touchend', handleGlobalTouchEnd);
        };
    }, []); // Empty dependency array - always mounted

    if (!isVisible) {
        return null;
    }

    return (
        <div
            ref={dragRef}
            className={`connection-icon ${isConnected ? 'connected' : 'disconnected'} ${isDragging ? 'dragging' : ''} ${isMinimized ? 'minimized' : ''}`}
            style={{
                position: 'fixed',
                left: `${position.x}px`,
                top: `${position.y}px`,
                zIndex: isDragging ? 9999 : 1000,
                cursor: isDragging ? 'grabbing' : 'grab'
            }}
            onMouseDown={handleMouseDown}
            onTouchStart={(e) => {
                handleTouchStart(e);
                setShowTooltip(true);
                if (tooltipTimeoutRef.current) {
                    clearTimeout(tooltipTimeoutRef.current);
                }
            }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onDoubleClick={handleDoubleClick}
            onContextMenu={handleRightClick}
            title={`${isConnected ? 'Conectado' : 'Desconectado'} - Arrastra para mover, Doble click para minimizar, Click derecho para opciones - Siempre arrastrable`}
            draggable={true} // Enable native dragging as fallback
        >
            {isConnected ? (
                <FaWifi
                    className={`wifi-icon ${isMinimized ? 'minimized' : ''}`}
                    size={isMinimized ? 20 : 24}
                />
            ) : (
                <FaWifi
                    className={`wifi-icon disconnected ${isMinimized ? 'minimized' : ''}`}
                    size={isMinimized ? 20 : 24}
                />
            )}

            {!isMinimized && (
                <div className="status-text">
                    {isConnected ? 'Online' : 'Offline'}
                </div>
            )}

            <div className="status-indicator"></div>

            {showTooltip && (
                <div className={`network-tooltip ${position.y < 150 ? 'below' : ''}`}>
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
        </div>
    );
};

export default ConnectionIcon;