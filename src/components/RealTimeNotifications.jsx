import React, { useState, useEffect } from 'react';
import { FaSync, FaUpload, FaTrash, FaFolderPlus, FaCopy, FaFolder } from 'react-icons/fa';
import { useFileSync } from '../contexts/FileSyncContext';
import './RealTimeNotifications.css';

const RealTimeNotifications = () => {
    // Desktop notifications disabled as requested.
    // Logs are now handled by NotificationCenter app via NotificationContext.
    return null;
};

export default RealTimeNotifications;