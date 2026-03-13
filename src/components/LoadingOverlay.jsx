import React, { useState, useEffect, useRef } from 'react';
import './LoadingOverlay.css';

const SYSTEM_FILES = [
    'boot_sector.bin',
    'kernel_core.sys',
    'ui_rendering_engine.dll',
    'network_stack.cfg',
    'security_protocols.dat',
    'filesystem_handler.sys',
    'driver_input_io.sys'
];

const LoadingOverlay = ({ isVisible, onFinished }) => {
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [targetPos, setTargetPos] = useState({ x: 0, y: 0 });
    const [loadingFiles, setLoadingFiles] = useState([]);
    const [progress, setProgress] = useState(0);
    const requestRef = useRef();

    // Smooth mouse following (lerp)
    useEffect(() => {
        const handleMouseMove = (e) => {
            setTargetPos({ x: e.clientX, y: e.clientY });
        };

        window.addEventListener('mousemove', handleMouseMove);

        const animate = () => {
            setMousePos(prev => ({
                x: prev.x + (targetPos.x - prev.x) * 0.1,
                y: prev.y + (targetPos.y - prev.y) * 0.1
            }));
            requestRef.current = requestAnimationFrame(animate);
        };

        requestRef.current = requestAnimationFrame(animate);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            cancelAnimationFrame(requestRef.current);
        };
    }, [targetPos]);

    // Simulated file loading
    useEffect(() => {
        if (!isVisible) return;

        let currentFileIndex = 0;
        const interval = setInterval(() => {
            if (currentFileIndex < SYSTEM_FILES.length) {
                setLoadingFiles(prev => [...prev.slice(-3), {
                    name: SYSTEM_FILES[currentFileIndex],
                    status: 'OK',
                    id: Date.now()
                }]);
                currentFileIndex++;
                setProgress(Math.floor((currentFileIndex / SYSTEM_FILES.length) * 100));
            } else {
                clearInterval(interval);
                setTimeout(onFinished, 1000);
            }
        }, 500);

        return () => clearInterval(interval);
    }, [isVisible, onFinished]);

    if (!isVisible) return null;

    return (
        <div
            className="loading-overlay"
            style={{
                left: mousePos.x + 20,
                top: mousePos.y + 20
            }}
        >
            <div className="loading-overlay-header">
                <span className="terminal-prompt">&gt;</span> SYSTEM_INIT
                <span className="loading-percentage">{progress}%</span>
            </div>
            <div className="loading-files-list">
                {loadingFiles.map((file) => (
                    <div key={file.id} className="loading-file-item">
                        <span className="file-name">{file.name}</span>
                        <span className="file-status">[{file.status}]</span>
                    </div>
                ))}
            </div>
            <div className="loading-scanline"></div>
        </div>
    );
};

export default LoadingOverlay;
