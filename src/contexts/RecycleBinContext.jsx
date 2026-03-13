import React, { createContext, useContext, useState, useEffect } from 'react';

const RecycleBinContext = createContext();

export const useRecycleBin = () => {
    const context = useContext(RecycleBinContext);
    if (!context) {
        throw new Error('useRecycleBin must be used within a RecycleBinProvider');
    }
    return context;
};

export const RecycleBinProvider = ({ children }) => {
    const [binItems, setBinItems] = useState(() => {
        const saved = localStorage.getItem('recycleBin');
        return saved ? JSON.parse(saved) : [];
    });

    useEffect(() => {
        localStorage.setItem('recycleBin', JSON.stringify(binItems));
    }, [binItems]);

    const moveToBin = (item) => {
        // item: { name, path, type, originalParentPath }
        const newItem = {
            ...item,
            deletedAt: new Date().toISOString(),
            id: Date.now() + Math.random().toString(36).substr(2, 9)
        };
        setBinItems(prev => [newItem, ...prev]);
    };

    const restoreItem = (id) => {
        const item = binItems.find(i => i.id === id);
        if (item) {
            setBinItems(prev => prev.filter(i => i.id !== id));
            return item;
        }
        return null;
    };

    const deletePermanently = (id) => {
        setBinItems(prev => prev.filter(i => i.id !== id));
    };

    const emptyBin = () => {
        setBinItems([]);
    };

    return (
        <RecycleBinContext.Provider value={{
            binItems,
            moveToBin,
            restoreItem,
            deletePermanently,
            emptyBin
        }}>
            {children}
        </RecycleBinContext.Provider>
    );
};
