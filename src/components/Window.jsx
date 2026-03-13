import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { VscChromeMinimize, VscChromeMaximize, VscChromeClose } from 'react-icons/vsc';
import { FaWindows } from 'react-icons/fa';
import { MdFullscreen, MdFullscreenExit } from 'react-icons/md';
import './Window.css';

const Window = ({
    isOpen,
    onClose,
    isMinimized,
    onMinimize,
    onStartClick,
    title,
    icon,
    children,
    defaultWidth = 640,
    defaultHeight = 480,
    minWidth = 300,
    minHeight = 300,
    resizable = true,
    className = '',
    style = {},
    onMouseDown,
    onMaximizeChange
}) => {
    // Load saved state or default
    const getSavedState = () => {
        try {
            const saved = localStorage.getItem(`window_prefs_${title}`);
            if (saved) return JSON.parse(saved);
        } catch (e) {
            console.error('Error loading window prefs:', e);
        }
        return null;
    };

    const savedState = getSavedState();

    const [isMaximized, setIsMaximized] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isResizing, setIsResizing] = useState(false);

    // Initialize with saved position or 0,0 (triggers centering)
    const [position, setPosition] = useState(savedState?.position || { x: 0, y: 0 });
    // Initialize with saved size or defaults
    const [size, setSize] = useState(savedState?.size || { width: defaultWidth, height: defaultHeight });

    const [ghostPosition, setGhostPosition] = useState({ x: 0, y: 0 });
    const [ghostSize, setGhostSize] = useState({ width: defaultWidth, height: defaultHeight });

    // Refs for stable initial state during interaction
    const startRectRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
    const startTouchRef = useRef({ x: 0, y: 0 });
    const ghostPositionRef = useRef({ x: 0, y: 0 });
    const ghostSizeRef = useRef({ width: defaultWidth, height: defaultHeight });

    const [resizeDirection, setResizeDirection] = useState(null);

    // Store last position before maximizing
    const [lastPosition, setLastPosition] = useState({ x: 0, y: 0 });
    const [lastSize, setLastSize] = useState({ width: 640, height: 480 });

    const windowRef = useRef(null);

    // Center window on first open ONLY if no saved position and currently at 0,0
    useEffect(() => {
        if (isOpen && position.x === 0 && position.y === 0 && !savedState) {
            const centerX = (window.innerWidth - size.width) / 2;
            const centerY = (window.innerHeight - size.height) / 2;
            const newPos = { x: centerX, y: centerY };
            setPosition(newPos);
        }
    }, [isOpen]);

    // Handle Visual Viewport for Mobile Keyboard
    useEffect(() => {
        const updateVh = () => {
            let vh = window.innerHeight * 0.01;
            if (window.visualViewport) {
                // visualViewport height shrinks when on-screen keyboard appears
                vh = window.visualViewport.height * 0.01;
            }
            document.documentElement.style.setProperty('--vh', `${vh}px`);
        };

        updateVh(); // Initial set
        window.addEventListener('resize', updateVh);

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', updateVh);
        }

        return () => {
            window.removeEventListener('resize', updateVh);
            if (window.visualViewport) {
                window.visualViewport.removeEventListener('resize', updateVh);
            }
        };
    }, []);

    const saveState = (newPos, newSize) => {
        try {
            const prefs = {
                position: newPos,
                size: newSize
            };
            localStorage.setItem(`window_prefs_${title}`, JSON.stringify(prefs));
        } catch (e) {
            console.error('Error saving window prefs:', e);
        }
    };

    // Window drag handlers
    const handleMouseDown = (e) => {
        if (onMouseDown) onMouseDown(e); // Notify parent
        if (e.target.closest('.window-controls') || e.target.closest('.resize-handle')) return;
        if (isMaximized) return; // Don't drag when maximized
        setIsDragging(true);
        const rect = windowRef.current.getBoundingClientRect();
        startRectRef.current = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
        startTouchRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleTouchStart = (e) => {
        if (onMouseDown) onMouseDown(e); // Notify parent
        if (e.target.closest('.window-controls') || e.target.closest('.resize-handle')) return;
        if (isMaximized) return;

        const touch = e.touches[0];
        setIsDragging(true);
        const rect = windowRef.current.getBoundingClientRect();
        startRectRef.current = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
        startTouchRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleMouseMove = (e) => {
        if (isDragging) {
            const deltaX = e.clientX - startTouchRef.current.x;
            const deltaY = e.clientY - startTouchRef.current.y;
            const newPos = {
                x: startRectRef.current.x + deltaX,
                y: Math.max(0, startRectRef.current.y + deltaY)
            };
            setPosition(newPos);
        } else if (isResizing && resizeDirection) {
            handleLiveResize(e);
        }
    };

    const handleTouchMove = (e) => {
        if (!isDragging && !isResizing) return;

        const touch = e.touches[0];
        if (isDragging) {
            const deltaX = touch.clientX - startTouchRef.current.x;
            const deltaY = touch.clientY - startTouchRef.current.y;
            const newPos = {
                x: startRectRef.current.x + deltaX,
                y: Math.max(0, startRectRef.current.y + deltaY)
            };
            setPosition(newPos);
        } else if (isResizing && resizeDirection) {
            handleLiveResize(touch);
        }

        if (e.cancelable) e.preventDefault();
    };

    const handleMouseUp = () => {
        if (isDragging || isResizing) {
            saveState(position, size);
        }
        setIsDragging(false);
        setIsResizing(false);
        setResizeDirection(null);
    };

    useEffect(() => {
        if (isDragging || isResizing) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.addEventListener('touchmove', handleTouchMove, { passive: false });
            document.addEventListener('touchend', handleMouseUp);
        }
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.removeEventListener('touchmove', handleTouchMove);
            document.removeEventListener('touchend', handleMouseUp);
        };
    }, [isDragging, isResizing, resizeDirection, position, size]); // Added position/size dependencies for closure freshness if needed, though refs are used for start

    // Maximize/Restore
    const toggleMaximize = () => {
        if (!isMaximized) {
            // Store current position and size before maximizing
            setLastPosition({ ...position });
            setLastSize({ ...size });
            setIsMaximized(true);
            if (onMaximizeChange) onMaximizeChange(true);
        } else {
            // Restore last position and size
            setIsMaximized(false);
            if (onMaximizeChange) onMaximizeChange(false);
            setPosition({ ...lastPosition });
            setSize({ ...lastSize });
        }
    };

    // Toggle Fullscreen
    const toggleFullscreen = () => {
        if (!isFullscreen) {
            // Enter fullscreen
            const elem = document.documentElement;
            if (elem.requestFullscreen) {
                elem.requestFullscreen();
            } else if (elem.webkitRequestFullscreen) {
                elem.webkitRequestFullscreen();
            } else if (elem.msRequestFullscreen) {
                elem.msRequestFullscreen();
            }
            setIsFullscreen(true);
        } else {
            // Exit fullscreen
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
            setIsFullscreen(false);
        }
    };

    // Listen for fullscreen change
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    // Auto-unmaximize when switching to mobile mode
    useEffect(() => {
        const checkMobile = () => {
            if (window.innerWidth <= 768 && isMaximized) {
                setIsMaximized(false);
                if (onMaximizeChange) onMaximizeChange(false);
            }
        };

        window.addEventListener('resize', checkMobile);
        // Also check on mount
        checkMobile();

        return () => window.removeEventListener('resize', checkMobile);
    }, [isMaximized, onMaximizeChange]);

    // Minimize
    const handleMinimize = () => {
        if (onMinimize) onMinimize();
    };

    // Resize handlers
    const handleResizeStart = (e, direction) => {
        if (!resizable || isMaximized) return;
        if (e.type === 'mousedown') e.stopPropagation();

        const touch = e.touches ? e.touches[0] : e;
        const rect = windowRef.current.getBoundingClientRect();
        const initialRect = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };

        startRectRef.current = initialRect;
        startTouchRef.current = { x: touch.clientX, y: touch.clientY };

        setIsResizing(true);
        setResizeDirection(direction);
    };

    const handleLiveResize = (e) => {
        if (!resizable || !resizeDirection) return;

        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);

        const deltaX = clientX - startTouchRef.current.x;
        const deltaY = clientY - startTouchRef.current.y;

        let newWidth = startRectRef.current.width;
        let newHeight = startRectRef.current.height;
        let newX = startRectRef.current.x;
        let newY = startRectRef.current.y;

        if (resizeDirection.includes('e')) {
            newWidth = Math.max(minWidth, startRectRef.current.width + deltaX);
        }
        if (resizeDirection.includes('s')) {
            newHeight = Math.max(minHeight, startRectRef.current.height + deltaY);
        }
        if (resizeDirection.includes('w')) {
            const possibleWidth = startRectRef.current.width - deltaX;
            newWidth = Math.max(minWidth, possibleWidth);
            if (possibleWidth > minWidth) {
                newX = startRectRef.current.x + deltaX;
            } else {
                newX = startRectRef.current.x + (startRectRef.current.width - minWidth);
            }
        }
        if (resizeDirection.includes('n')) {
            const possibleHeight = startRectRef.current.height - deltaY;
            newHeight = Math.max(minHeight, possibleHeight);
            if (possibleHeight > minHeight) {
                newY = startRectRef.current.y + deltaY;
            } else {
                newY = startRectRef.current.y + (startRectRef.current.height - minHeight);
            }
        }

        const newSize = { width: newWidth, height: newHeight };
        const newPos = { x: newX, y: newY };
        setSize(newSize);
        setPosition(newPos);
    };

    if (!isOpen) return null;

    const windowStyle = isMaximized
        ? {
            ...style, // Merge passed style (zIndex)
        }
        : {
            position: 'fixed',
            top: position.y,
            left: position.x,
            width: size.width,
            height: size.height,
            transform: 'none',
            ...style // Merge passed style (zIndex)
        };

    return (
        <div
            ref={windowRef}
            className={`window ${className} ${isMaximized ? 'maximized' : ''} ${isMinimized ? 'minimized' : ''} ${isResizing ? 'resizing' : ''} ${isDragging ? 'dragging' : ''}`}
            style={windowStyle}
            onMouseDown={onMouseDown}
        >
            {/* Window Header */}
            <div
                className="window-header"
                onMouseDown={handleMouseDown}
                onTouchStart={handleTouchStart}
            >
                <div className="window-title">
                    {icon && <span className="window-icon">{icon}</span>}
                    {title}
                    {isResizing && (
                        <span className="resize-info">
                            {Math.round(size.width)} × {Math.round(size.height)}
                        </span>
                    )}
                </div>

                <div className="window-controls">

                    <div className="control-btn minimize" onClick={handleMinimize}>
                        <VscChromeMinimize />
                    </div>
                    <div className="control-btn maximize" onClick={toggleMaximize}>
                        {isMaximized ? <VscChromeMaximize /> : <VscChromeMaximize />}
                    </div>
                    <div className="control-btn close" onClick={onClose}>
                        <VscChromeClose />
                    </div>
                </div>
            </div>

            {/* Window Content */}
            <div className="window-content">
                {children}
            </div>

            {/* Resize Handles */}
            {(isDragging || isResizing) && (
                // Only show overlay to catch events if mouse leaves window, but simple document listener is enough usually.
                // Actually we remove the Ghost Portal entirely.
                null
            )}

            {/* Resize Handles */}
            {resizable && !isMaximized && (
                <>
                    <div className="resize-handle n" onMouseDown={(e) => handleResizeStart(e, 'n')} onTouchStart={(e) => handleResizeStart(e, 'n')} />
                    <div className="resize-handle s" onMouseDown={(e) => handleResizeStart(e, 's')} onTouchStart={(e) => handleResizeStart(e, 's')} />
                    <div className="resize-handle e" onMouseDown={(e) => handleResizeStart(e, 'e')} onTouchStart={(e) => handleResizeStart(e, 'e')} />
                    <div className="resize-handle w" onMouseDown={(e) => handleResizeStart(e, 'w')} onTouchStart={(e) => handleResizeStart(e, 'w')} />
                    <div className="resize-handle ne" onMouseDown={(e) => handleResizeStart(e, 'ne')} onTouchStart={(e) => handleResizeStart(e, 'ne')} />
                    <div className="resize-handle nw" onMouseDown={(e) => handleResizeStart(e, 'nw')} onTouchStart={(e) => handleResizeStart(e, 'nw')} />
                    <div className="resize-handle se" onMouseDown={(e) => handleResizeStart(e, 'se')} onTouchStart={(e) => handleResizeStart(e, 'se')} />
                    <div className="resize-handle sw" onMouseDown={(e) => handleResizeStart(e, 'sw')} onTouchStart={(e) => handleResizeStart(e, 'sw')} />
                </>
            )}
        </div>
    );
};

export default Window;
