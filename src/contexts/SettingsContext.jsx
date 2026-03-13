import React, { createContext, useContext, useState, useEffect } from 'react';

const SettingsContext = createContext();

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (!context) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};

export const SettingsProvider = ({ children }) => {
    const [volume, setVolumeState] = useState(() => {
        const saved = localStorage.getItem('antigravity_volume');
        return saved !== null ? parseInt(saved, 10) : 80;
    });

    const setVolume = (newVolume) => {
        const vol = Math.min(Math.max(0, newVolume), 100);
        setVolumeState(vol);
        localStorage.setItem('antigravity_volume', vol.toString());

        // Dispatch a custom event for non-react consumers if needed, 
        // but here we primarily use the context.
        window.dispatchEvent(new CustomEvent('antigravity_volume_change', { detail: vol }));
    };

    const value = {
        volume,
        setVolume
    };

    return (
        <SettingsContext.Provider value={value}>
            {children}
        </SettingsContext.Provider>
    );
};

export default SettingsContext;
