import React, { useState, useEffect } from 'react';
import './LoadingScreen.css';
import mandalaLogo from '../assets/mandala.png';

const LoadingScreen = ({ onFinished }) => {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setProgress((prev) => {
                if (prev >= 100) {
                    clearInterval(interval);
                    setTimeout(() => {
                        onFinished();
                    }, 500);
                    return 100;
                }
                // Random increment to make it look more realistic
                const increment = Math.floor(Math.random() * 10) + 1;
                return Math.min(prev + increment, 100);
            });
        }, 150);

        return () => clearInterval(interval);
    }, [onFinished]);

    return (
        <div className="loading-screen">
            <div className="loading-content">
                <div className="mandala-container">
                    <img src={mandalaLogo} alt="Mandala Logo" className="mandala-logo" />
                    <div className="mandala-glow"></div>
                </div>
                <div className="progress-container">
                    <div className="progress-bar" style={{ width: `${progress}%` }}></div>
                </div>
                <div className="progress-text">{progress}%</div>
                <div className="loading-status">Cargando Energías...</div>
            </div>
        </div>
    );
};

export default LoadingScreen;
