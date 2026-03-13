import React, { createContext, useContext, useState, useEffect } from 'react';

const RecentFilesContext = createContext();

export const useRecentFiles = () => {
    const context = useContext(RecentFilesContext);
    if (!context) {
        throw new Error('useRecentFiles must be used within a RecentFilesProvider');
    }
    return context;
};

export const RecentFilesProvider = ({ children }) => {
    const [recentFiles, setRecentFiles] = useState(() => {
        const saved = localStorage.getItem('recent_files');
        return saved ? JSON.parse(saved) : [];
    });

    useEffect(() => {
        localStorage.setItem('recent_files', JSON.stringify(recentFiles));
    }, [recentFiles]);

    const addRecentFile = (file) => {
        // file: { name: string, path: string, type: 'file' | 'folder' }
        setRecentFiles(prev => {
            // Remove if already exists (to move to top)
            const filtered = prev.filter(f => f.name !== file.name || f.path !== file.path);

            const newItem = {
                ...file,
                timestamp: new Date().toISOString()
            };

            // Limit to 10 most recent
            return [newItem, ...filtered].slice(0, 10);
        });
    };

    const clearRecentFiles = () => {
        setRecentFiles([]);
    };

    return (
        <RecentFilesContext.Provider value={{ recentFiles, addRecentFile, clearRecentFiles }}>
            {children}
        </RecentFilesContext.Provider>
    );
};
