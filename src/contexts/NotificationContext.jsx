import React, { createContext, useContext, useEffect, useState } from 'react';
import { useFileSync } from './FileSyncContext';

const NotificationContext = createContext();

export const useNotifications = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotifications must be used within a NotificationProvider');
    }
    return context;
};

export const NotificationProvider = ({ children }) => {
    const { updateInfo } = useFileSync();
    const [notifications, setNotifications] = useState(() => {
        const saved = localStorage.getItem('antigravity_notifications');
        return saved ? JSON.parse(saved) : [];
    });

    useEffect(() => {
        if (updateInfo) {
            const newNotification = {
                id: Date.now(),
                type: updateInfo.type,
                item: updateInfo.item,
                path: updateInfo.path,
                timestamp: new Date().toISOString(),
                read: false
            };

            setNotifications(prev => {
                const updated = [newNotification, ...prev].slice(0, 100); // Keep last 100
                localStorage.setItem('antigravity_notifications', JSON.stringify(updated));
                return updated;
            });
        }
    }, [updateInfo]);

    const clearHistory = () => {
        setNotifications([]);
        localStorage.removeItem('antigravity_notifications');
    };

    const markAllAsRead = () => {
        setNotifications(prev => {
            const updated = prev.map(n => ({ ...n, read: true }));
            localStorage.setItem('antigravity_notifications', JSON.stringify(updated));
            return updated;
        });
    };

    const addNotification = (type, item, path = '') => {
        const newNotification = {
            id: Date.now(),
            type,
            item,
            path,
            timestamp: new Date().toISOString(),
            read: false
        };

        setNotifications(prev => {
            const updated = [newNotification, ...prev].slice(0, 100);
            localStorage.setItem('antigravity_notifications', JSON.stringify(updated));
            return updated;
        });
    };

    const value = {
        notifications,
        clearHistory,
        markAllAsRead,
        addNotification,
        unreadCount: notifications.filter(n => !n.read).length
    };

    return (
        <NotificationContext.Provider value={value}>
            {children}
        </NotificationContext.Provider>
    );
};

export default NotificationContext;
