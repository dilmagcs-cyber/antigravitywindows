import React, { useEffect, useRef } from 'react';

const GestureManager = ({ onSwipeUp, onSwipeDown, onSwipeLeft, onSwipeRight }) => {
    const touchStart = useRef({ x: 0, y: 0, time: 0 });
    const SWIPE_THRESHOLD = 50;
    const EDGE_THRESHOLD = 30; // Threshold for edge swipes

    useEffect(() => {
        const handleTouchStart = (e) => {
            const touch = e.touches[0];
            touchStart.current = {
                x: touch.clientX,
                y: touch.clientY,
                time: Date.now()
            };
        };

        const handleTouchEnd = (e) => {
            const touch = e.changedTouches[0];
            const deltaX = touch.clientX - touchStart.current.x;
            const deltaY = touch.clientY - touchStart.current.y;
            const deltaTime = Date.now() - touchStart.current.time;

            // Only consider swipes that are fast enough (optional but improves UX)
            if (deltaTime > 300) return;

            const absX = Math.abs(deltaX);
            const absY = Math.abs(deltaY);

            if (absX > absY) {
                // Horizontal swipe
                if (absX > SWIPE_THRESHOLD) {
                    if (deltaX > 0) {
                        // Swipe Right (from left edge?)
                        if (touchStart.current.x < EDGE_THRESHOLD) {
                            onSwipeRight();
                        }
                    } else {
                        // Swipe Left (from right edge?)
                        if (touchStart.current.x > window.innerWidth - EDGE_THRESHOLD) {
                            onSwipeLeft();
                        }
                    }
                }
            } else {
                // Vertical swipe
                if (absY > SWIPE_THRESHOLD) {
                    if (deltaY < 0) {
                        // Swipe Up (from bottom edge?)
                        if (touchStart.current.y > window.innerHeight - EDGE_THRESHOLD) {
                            onSwipeUp();
                        }
                    } else {
                        // Swipe Down (from top edge?)
                        if (touchStart.current.y < EDGE_THRESHOLD) {
                            onSwipeDown();
                        }
                    }
                }
            }
        };

        document.addEventListener('touchstart', handleTouchStart, { passive: true });
        document.addEventListener('touchend', handleTouchEnd, { passive: true });

        return () => {
            document.removeEventListener('touchstart', handleTouchStart);
            document.removeEventListener('touchend', handleTouchEnd);
        };
    }, [onSwipeUp, onSwipeDown, onSwipeLeft, onSwipeRight]);

    return null; // This is a logic-only component
};

export default GestureManager;
