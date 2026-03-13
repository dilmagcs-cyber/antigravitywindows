import React, { forwardRef, useEffect } from 'react';
import {
    FaTrash,
    FaHistory,
    FaInfoCircle,
    FaExclamationTriangle,
    FaCheckCircle,
    FaUpload,
    FaSync,
    FaFolderPlus,
    FaCopy,
    FaTimes,
    FaTerminal
} from 'react-icons/fa';
import Window from './Window';
import { useNotifications } from '../contexts/NotificationContext';
import './NotificationCenter.css';

const NotificationCenter = forwardRef(({ isOpen, onClose, isMinimized, onMinimize, style, onMouseDown, onMaximizeChange }, ref) => {
    const { notifications, clearHistory, markAllAsRead } = useNotifications();

    useEffect(() => {
        if (isOpen && !isMinimized) {
            markAllAsRead();
        }
    }, [isOpen, isMinimized, notifications.length, markAllAsRead]);

    const getIcon = (type) => {
        switch (type) {
            case 'file_uploaded': return <FaUpload className="log-icon upload" />;
            case 'directory_created': return <FaFolderPlus className="log-icon folder" />;
            case 'item_deleted': return <FaTrash className="log-icon delete" />;
            case 'item_copied': return <FaCopy className="log-icon copy" />;
            case 'item_moved': return <FaSync className="log-icon move" />;
            default: return <FaInfoCircle className="log-icon info" />;
        }
    };

    const getMessage = (n) => {
        const name = n.item?.name || 'Item';
        switch (n.type) {
            case 'file_uploaded': return `Se subió el archivo "${name}"`;
            case 'directory_created': return `Se creó la carpeta "${name}"`;
            case 'item_deleted': return `Se eliminó "${name}"`;
            case 'item_copied': return `Se copió "${name}"`;
            case 'item_moved': return `Se movió "${name}"`;
            default: return `Evento de sistema: ${n.type}`;
        }
    };

    if (!isOpen) return null;

    return (
        <Window
            ref={ref}
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            title="Log de Sistema"
            icon={<FaTerminal className="title-icon" />}
            onMouseDown={onMouseDown}
            onMaximizeChange={onMaximizeChange}
            style={style}
            defaultWidth={500}
            defaultHeight={600}
            className="notification-center-window"
        >
            <div className="notification-center-content">
                <div className="window-toolbar">
                    <button className="toolbar-btn" onClick={clearHistory}>
                        <FaTrash /> Limpiar Historial
                    </button>
                    <div className="log-status">
                        {notifications.length} registros en total
                    </div>
                </div>

                <div className="log-container">
                    {notifications.length === 0 ? (
                        <div className="empty-log">
                            <FaHistory className="empty-icon" />
                            <p>No hay eventos registrados</p>
                        </div>
                    ) : (
                        <div className="log-list">
                            {notifications.map(n => (
                                <div key={n.id} className={`log-entry ${!n.read ? 'unread' : ''}`}>
                                    <div className="log-icon-wrapper">
                                        {getIcon(n.type)}
                                    </div>
                                    <div className="log-body">
                                        <div className="log-message">{getMessage(n)}</div>
                                        <div className="log-meta">
                                            <span className="log-path">{n.path || '/'}</span>
                                            <span className="log-time">
                                                {new Date(n.timestamp).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </Window>
    );
});

export default NotificationCenter;
