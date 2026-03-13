import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const FileSyncContext = createContext();

export const useFileSync = () => {
    const context = useContext(FileSyncContext);
    if (!context) {
        throw new Error('useFileSync must be used within a FileSyncProvider');
    }
    return context;
};

// Auto-detect server URL based on current location
// When using Vite proxy, we should use relative paths
const getServerUrl = () => {
    // Return empty string to let it use current origin and respect proxy (more stable)
    return '';
};

const getApiUrl = () => {
    return '/api';
};

export const FileSyncProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [updateInfo, setUpdateInfo] = useState(null);
    const [serverUrl] = useState(getServerUrl());
    const [apiUrl] = useState(getApiUrl());

    useEffect(() => {
        // Initialize socket connection with auto-detected URL
        const newSocket = io(serverUrl, {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
        });

        newSocket.on('connect', () => {
            console.log('Connected to file sync server:', newSocket.id);
            console.log('Server URL:', serverUrl);
            console.log('API URL:', apiUrl);
            setSocket(newSocket);
        });

        newSocket.on('disconnect', () => {
            console.log('Disconnected from file sync server');
            setSocket(null);
        });

        newSocket.on('directory_changed', (data) => {
            console.log('Directory changed:', data);
            setUpdateInfo(data);
            setLastUpdate(new Date());
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error);
            console.log('Attempting to connect to:', serverUrl);
        });

        return () => {
            newSocket.close();
        };
    }, [serverUrl]);

    const value = {
        socket,
        isConnected: socket?.connected || false,
        lastUpdate,
        updateInfo,
        refreshTrigger: lastUpdate?.getTime(), // Used as key to trigger re-renders
        serverUrl,
        apiUrl // Expose API URL for components
    };

    return (
        <FileSyncContext.Provider value={value}>
            {children}
        </FileSyncContext.Provider>
    );
};

export default FileSyncContext;