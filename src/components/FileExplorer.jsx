import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import Window from './Window';
import { createPortal } from 'react-dom';
import {
    FaArrowLeft,
    FaArrowRight,
    FaArrowUp,
    FaSearch,
    FaHome,
    FaDesktop,
    FaDownload,
    FaMusic,
    FaImage,
    FaVideo,
    FaFile,
    FaFolder,
    FaCloudUploadAlt,
    FaPlus,
    FaSync,
    FaTrash,
    FaCamera,
} from 'react-icons/fa';
import { useFileSync } from '../contexts/FileSyncContext';
import { useRecentFiles } from '../contexts/RecentFilesContext';
import { useRecycleBin } from '../contexts/RecycleBinContext';
import { useNotifications } from '../contexts/NotificationContext';

import './FileExplorer.css';

const FileExplorer = forwardRef(({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown, onMaximizeChange, onRecycleBinOpen }, ref) => {
    const [files, setFiles] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('Home');
    const [currentPath, setCurrentPath] = useState('');
    const [contextMenu, setContextMenu] = useState(null);
    const [clipboard, setClipboard] = useState(null);
    const [error, setError] = useState(null);
    const [isWindowMaximized, setIsWindowMaximized] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [folderName, setFolderName] = useState('');
    const [uploadProgress, setUploadProgress] = useState(0);
    const fileInputRef = useRef(null);
    const folderInputRef = useRef(null);
    const { updateInfo, refreshTrigger } = useFileSync();
    const { addRecentFile } = useRecentFiles();
    const { moveToBin } = useRecycleBin();
    const { addNotification } = useNotifications();

    const [isEditingPath, setIsEditingPath] = useState(false);
    const [pathValue, setPathValue] = useState('');
    const addressInputRef = useRef(null);

    // Search state
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState(null);
    const [isSearching, setIsSearching] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const searchInputRef = useRef(null);

    const [dragOverItem, setDragOverItem] = useState(null); // Track which folder is being hovered during drag




    // Fetch file list from backend
    const fetchFiles = async (path = currentPath) => {
        setError(null);
        try {
            const response = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
            if (response.ok) {
                const data = await response.json();
                setFiles(data);
            } else {
                let errorMsg = `Server Error: ${response.status}`;
                const text = await response.text();
                try {
                    const errData = JSON.parse(text);
                    if (errData.error) errorMsg += ` - ${errData.error}`;
                    if (errData.details) errorMsg += ` (${errData.details})`;
                } catch {
                    // Response was not JSON (likely HTML or raw text)
                    if (text.includes('ECONNREFUSED')) {
                        errorMsg = "Backend server not running. Please run 'npm run dev:all'";
                    } else if (text.length < 200) {
                        errorMsg += ` - ${text}`;
                    } else {
                        console.error('Checking server response:', text);
                        errorMsg += " - check console for details (Response is non-JSON)";
                    }
                }
                console.error(errorMsg);
                setError(errorMsg);
                setFiles([]);
            }
        } catch (err) {
            console.error('Error fetching files:', err);
            setError(`Network Error: ${err.message}`);
            setFiles([]);
        }
    };

    // Expose refresh method to parent
    useImperativeHandle(ref, () => ({
        refresh: () => fetchFiles(currentPath)
    }));

    // Load files when explorer becomes visible or path changes
    useEffect(() => {
        if (isOpen) {
            fetchFiles(currentPath);
            setSearchQuery('');
            setSearchResults(null);
            setSuggestions([]);
            setShowSuggestions(false);
        }
    }, [isOpen, currentPath]);

    // Live search for suggestions
    useEffect(() => {
        if (!searchQuery.trim()) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        const fetchSuggestions = async () => {
            try {
                const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
                if (response.ok) {
                    const data = await response.json();
                    setSuggestions(data.slice(0, 8)); // top 8 suggestions
                    setShowSuggestions(true);
                }
            } catch (err) {
                console.error(err);
            }
        };

        const timeoutId = setTimeout(fetchSuggestions, 200);
        return () => clearTimeout(timeoutId);
    }, [searchQuery]);

    const performSearch = async (query) => {
        if (!query.trim()) {
            setSearchResults(null);
            return;
        }

        setIsSearching(true);
        setShowSuggestions(false);
        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            if (response.ok) {
                const data = await response.json();
                setSearchResults(data);
            } else {
                setSearchResults([]);
            }
        } catch (error) {
            console.error("Search error:", error);
            setSearchResults([]);
        } finally {
            setIsSearching(false);
        }
    };

    // Auto-refresh when file changes are detected
    useEffect(() => {
        if (isOpen && updateInfo && refreshTrigger) {
            let shouldRefresh = false;

            if (updateInfo.type === 'item_moved') {
                // Refresh if we are either the source or destination folder
                shouldRefresh =
                    updateInfo.sourcePath === currentPath ||
                    updateInfo.destinationPath === currentPath ||
                    currentPath.startsWith(updateInfo.sourcePath + '/') ||
                    currentPath.startsWith(updateInfo.destinationPath + '/');
            } else {
                // Default logic for other events (file_uploaded, item_deleted, etc.)
                const affectedPath = updateInfo.path;
                shouldRefresh =
                    affectedPath === currentPath || // Current directory changed
                    affectedPath === '' || // Root changed
                    currentPath.startsWith(affectedPath + '/') || // Parent directory changed
                    updateInfo.item?.path === currentPath; // Current directory itself changed
            }

            // If we are in search mode, any change might affect search results
            if (searchResults && (updateInfo.type === 'item_deleted' || updateInfo.type === 'item_moved' || updateInfo.type === 'file_uploaded' || updateInfo.type === 'file_modified')) {
                shouldRefresh = true;
            }

            if (shouldRefresh) {
                console.log('Auto-refreshing File Explorer due to:', updateInfo);
                if (searchResults) {
                    performSearch(searchQuery);
                } else {
                    fetchFiles(currentPath);
                }
            }
        }
    }, [refreshTrigger, isOpen, currentPath, updateInfo, searchResults, searchQuery]);

    // Trigger hidden file input
    const handleUploadClick = () => {
        if (fileInputRef.current) fileInputRef.current.click();
    };

    // Upload a selected file
    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);

        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
                const progress = Math.round((event.loaded / event.total) * 100);
                setUploadProgress(progress);
            }
        });

        xhr.addEventListener('load', () => {
            setUploadProgress(0);
            if (xhr.status >= 200 && xhr.status < 300) {
                fetchFiles();
            } else {
                addNotification('error', 'Carga fallida', currentPath);
            }
        });

        xhr.addEventListener('error', () => {
            setUploadProgress(0);
            addNotification('error', 'Error al subir archivo', currentPath);
        });

        xhr.open('POST', `/api/upload?path=${encodeURIComponent(currentPath)}`);
        xhr.send(formData);
    };

    // Open any file in a new browser tab (encode spaces and special chars)
    const handleFileClick = (file) => {
        if (file.type === 'folder') {
            setCurrentPath(file.path || file.name);
        } else {
            // Use file.path if available, otherwise use file.name (for root files)
            const filePath = file.path || file.name;

            // Split by '/' and encode each part to handle spaces and special characters
            const pathParts = filePath.split('/').filter(part => part).map(part => encodeURIComponent(part));
            const url = `/uploads/${pathParts.join('/')}`;
            console.log('Opening file:', file.name, 'path:', filePath, '→', url);

            // Open in new tab
            const newWindow = window.open(url, '_blank');

            // Check if popup was blocked
            if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
                addNotification('warning', 'Pop-up bloqueado', 'Por favor permite pestañas nuevas');
            }

            // Track recent file
            addRecentFile({
                name: file.name,
                path: filePath,
                type: 'file'
            });
        }
    };

    const handleUpClick = () => {
        if (currentPath === '') return;
        const parts = currentPath.split('/');
        parts.pop();
        setCurrentPath(parts.join('/'));
    };

    const handleAddressDoubleClick = () => {
        setPathValue(currentPath);
        setIsEditingPath(true);
        setTimeout(() => {
            if (addressInputRef.current) {
                addressInputRef.current.focus();
                addressInputRef.current.select();
            }
        }, 50);
    };

    const handlePathSubmit = (e) => {
        if (e.key === 'Enter') {
            const newPath = pathValue.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
            setCurrentPath(newPath);
            setIsEditingPath(false);

            // Re-sync category
            const matchingItem = sidebarItems.find(item => {
                const itemPath = item.category === 'Home' ? '' : item.category;
                return itemPath.toLowerCase() === newPath.toLowerCase();
            });
            if (matchingItem) {
                setSelectedCategory(matchingItem.category);
            }
        } else if (e.key === 'Escape') {
            setIsEditingPath(false);
        }
    };

    const handlePathBlur = () => {
        setIsEditingPath(false);
    };


    const handleCreateFolder = () => {
        setFolderName('');
        setShowModal(true);
        // Focus input after modal renders
        setTimeout(() => folderInputRef.current?.focus(), 100);
    };

    const handleConfirmCreateFolder = async () => {
        if (!folderName.trim()) return;
        try {
            const response = await fetch('/api/mkdir', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: currentPath, name: folderName.trim() })
            });
            if (response.ok) {
                fetchFiles();
                setShowModal(false);
                setFolderName('');
                addNotification('create', `Carpeta "${folderName}" creada`, currentPath);
            } else {
                addNotification('error', 'Error al crear carpeta', currentPath);
            }
        } catch (e) {
            console.error(e);
            addNotification('error', 'Error crítico al crear carpeta', currentPath);
        }
    };

    const handleCancelModal = () => {
        setShowModal(false);
        setFolderName('');
    };

    const handleModalKeyPress = (e) => {
        if (e.key === 'Enter') {
            handleConfirmCreateFolder();
        } else if (e.key === 'Escape') {
            handleCancelModal();
        }
    };

    // Drag and Drop
    const handleDragStart = (e, file) => {
        e.dataTransfer.setData('application/json', JSON.stringify(file));
    };

    const handleDragOver = (e) => {
        e.preventDefault();
    };

    const handleDrop = async (e, targetFolder) => {
        e.preventDefault();
        setDragOverItem(null);
        e.nativeEvent.dropHandled = true; // Prevent App.jsx global drop

        // Handle external files
        if (e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const filesToUpload = Array.from(e.dataTransfer.files);
                for (const file of filesToUpload) {
                    const formData = new FormData();
                    formData.append('file', file);
                    try {
                        await fetch(`/api/upload?path=${encodeURIComponent(targetFolder.path)}`, {
                            method: 'POST',
                            body: formData
                        });
                    } catch (err) { console.error('Upload error', err); }
                }
                fetchFiles();
            }
            return;
        }

        const fileData = e.dataTransfer.getData('application/json');
        if (!fileData) return;
        const sourceFile = JSON.parse(fileData);

        if (sourceFile.path === targetFolder.path) return; // Can't drop on itself

        try {
            const response = await fetch('/api/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: sourceFile.path,
                    destination: `${targetFolder.path}/${sourceFile.name}`
                })
            });
            if (response.ok) fetchFiles();
            else addNotification('error', 'Error al mover archivo', targetFolder.path);
        } catch (e) {
            console.error(e);
        }
    };

    const handleDropOnSidebar = async (e, targetCategory) => {
        e.preventDefault();
        setDragOverItem(null);
        e.nativeEvent.dropHandled = true;
        const targetPath = targetCategory === 'Home' ? '' : targetCategory;

        // Handle external files
        if (e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const filesToUpload = Array.from(e.dataTransfer.files);
                for (const file of filesToUpload) {
                    const formData = new FormData();
                    formData.append('file', file);
                    try {
                        await fetch(`/api/upload?path=${encodeURIComponent(targetPath)}`, {
                            method: 'POST',
                            body: formData
                        });
                    } catch (err) { console.error('Upload error', err); }
                }
                fetchFiles();
            }
            return;
        }

        const fileData = e.dataTransfer.getData('application/json');
        if (!fileData) return;

        try {
            const sourceFile = JSON.parse(fileData);

            // Basic validation to prevent moving to same folder
            // (This is a simple check, backend handles robust checks)
            const currentDir = currentPath || '';
            if (currentDir === targetPath) return;

            const response = await fetch('/api/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: sourceFile.path || sourceFile.name,
                    destination: targetPath ? `${targetPath}/${sourceFile.name}` : sourceFile.name
                })
            });

            if (response.ok) {
                fetchFiles();
                console.log(`Moved ${sourceFile.name} to ${targetCategory}`);
            } else {
                const error = await response.json();
                addNotification('error', `Error al mover: ${error.error}`, targetCategory);
            }
        } catch (e) {
            console.error('Sidebar drop error:', e);
        }
    };

    const handleDropIntoCurrent = async (e) => {
        e.preventDefault();
        setDragOverItem(null);
        e.nativeEvent.dropHandled = true; // Prevent App.jsx global drop

        // Handle external files
        if (e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const filesToUpload = Array.from(e.dataTransfer.files);
                for (const file of filesToUpload) {
                    const formData = new FormData();
                    formData.append('file', file);
                    try {
                        await fetch(`/api/upload?path=${encodeURIComponent(currentPath)}`, {
                            method: 'POST',
                            body: formData
                        });
                    } catch (err) { console.error('Upload error', err); }
                }
                fetchFiles();
            }
            return;
        }

        // Handle internal moves to the current directory
        const fileData = e.dataTransfer.getData('application/json');
        if (!fileData) return;

        try {
            const sourceFile = JSON.parse(fileData);
            if (sourceFile.type === 'app') return; // Can't move apps into folders yet

            // If it's already in the current folder, ignore
            const sourceDir = sourceFile.path.includes('/')
                ? sourceFile.path.substring(0, sourceFile.path.lastIndexOf('/'))
                : '';
            if (sourceDir === currentPath) return;

            const response = await fetch('/api/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: sourceFile.path,
                    destination: currentPath ? `${currentPath}/${sourceFile.name}` : sourceFile.name
                })
            });

            if (response.ok) fetchFiles();
            else addNotification('error', 'Error al mover archivo', currentPath);
        } catch (err) {
            console.error('Drop into current failed:', err);
        }
    };

    // Context Menu
    const handleContextMenu = (e, file) => {
        e.preventDefault();
        e.stopPropagation(); // Prevent event from bubbling to parent container
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            file: file
        });
    };

    const closeContextMenu = () => setContextMenu(null);

    const handleCopy = () => {
        if (contextMenu && contextMenu.file) {
            console.log('Copying to clipboard:', contextMenu.file);
            setClipboard({ type: 'copy', file: contextMenu.file });
            closeContextMenu();
        }
    };

    const handleCut = () => {
        if (contextMenu && contextMenu.file) {
            console.log('Cutting to clipboard:', contextMenu.file);
            setClipboard({ type: 'cut', file: contextMenu.file });
            closeContextMenu();
        }
    };

    const handlePaste = async () => {
        if (!clipboard || !clipboard.file) {
            console.warn('Clipboard empty or invalid');
            return;
        }

        const endpoint = clipboard.type === 'copy' ? '/api/copy' : '/api/move';
        const sourcePath = clipboard.file.path || clipboard.file.name;
        const destPath = currentPath ? `${currentPath}/${clipboard.file.name}` : clipboard.file.name;

        console.log(`Pasting ${clipboard.type}: ${sourcePath} -> ${destPath}`);

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    source: sourcePath,
                    destination: destPath
                })
            });

            if (response.ok) {
                fetchFiles();
                if (clipboard.type === 'cut') setClipboard(null);
                console.log('Paste successful');
            } else {
                const error = await response.json();
                addNotification('error', `Error al pegar: ${error.error}`, currentPath);
            }
        } catch (e) {
            console.error('Paste error:', e);
            addNotification('error', 'Error crítico al pegar', currentPath);
        }
        closeContextMenu();
    };

    const handleDelete = async () => {
        if (!contextMenu) return;

        const file = contextMenu.file;
        const itemType = file.type === 'folder' ? 'carpeta' : 'archivo';
        const confirmMessage = `¿Estás seguro de que deseas eliminar ${itemType} "${file.name}"?`;

        if (!window.confirm(confirmMessage)) {
            closeContextMenu();
            return;
        }

        try {
            const response = await fetch('/api/delete', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: file.path
                })
            });

            if (response.ok) {
                moveToBin({
                    name: file.name,
                    path: file.path,
                    type: file.type,
                    originalParentPath: currentPath
                });
                fetchFiles();
                console.log('Moved to Recycle Bin successfully:', file.name);
            } else {
                const error = await response.json();
                addNotification('error', `Error al eliminar: ${error.error}`, currentPath);
            }
        } catch (e) {
            console.error('Delete error:', e);
            addNotification('error', 'Error crítico al eliminar', currentPath);
        }
        closeContextMenu();
    };

    // Global click listener to close context menu
    useEffect(() => {
        const handleClick = () => closeContextMenu();
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);





    const sidebarItems = [
        { name: 'Home', icon: <FaHome color="#0078d4" />, category: 'Home' },
        { name: 'Desktop', icon: <FaDesktop color="#0078d4" />, category: 'Desktop' },
        { name: 'Downloads', icon: <FaDownload color="#0078d4" />, category: 'Downloads' },
        { name: 'Documents', icon: <FaFile color="#0078d4" />, category: 'Documents' },
        { name: 'Pictures', icon: <FaImage color="#0078d4" />, category: 'Pictures' },
        { name: 'Camara', icon: <FaCamera color="#0078d4" />, category: 'Camara' },
        { name: 'Music', icon: <FaMusic color="#0078d4" />, category: 'Music' },
        { name: 'Videos', icon: <FaVideo color="#0078d4" />, category: 'Videos' },
        { name: 'Recycle Bin', icon: <FaTrash color="#ccc" />, category: 'RecycleBin' },
    ];

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onStartClick={onStartClick}
            onMaximizeChange={(val) => {
                setIsWindowMaximized(val);
                if (onMaximizeChange) onMaximizeChange(val);
            }}
            title="File Explorer"
            icon={<FaFolder color="#e8b339" />}
            defaultWidth={640}
            defaultHeight={480}
            minWidth={300}
            resizable={true}
            className="file-explorer-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="file-explorer-content">
                {/* Toolbar */}
                <div className="explorer-toolbar">
                    <div className="nav-buttons">
                        <button onClick={handleUpClick} disabled={currentPath === ''}><FaArrowUp /></button>
                    </div>
                    <div className={`address-bar ${isEditingPath ? 'editing' : ''}`} onDoubleClick={handleAddressDoubleClick}>
                        <FaDesktop style={{ marginRight: '8px', color: '#666' }} />
                        {isEditingPath ? (
                            <input
                                ref={addressInputRef}
                                type="text"
                                className="address-input"
                                value={pathValue}
                                onChange={(e) => setPathValue(e.target.value)}
                                onKeyDown={handlePathSubmit}
                                onBlur={handlePathBlur}
                            />
                        ) : (
                            <>
                                <button className="breadcrumb-btn" onClick={() => { setCurrentPath(''); setSelectedCategory('Home'); setSearchResults(null); setSearchQuery(''); }}>This PC</button>
                                <span className="breadcrumb-separator"> &gt; </span>
                                {searchResults ? (
                                    <span style={{ fontSize: '13px', color: '#0078d4', fontWeight: '500' }}>Resultados para "{searchQuery}"</span>
                                ) : (
                                    !currentPath ? (
                                        <button className="breadcrumb-btn" onClick={() => { setCurrentPath(''); setSelectedCategory('Home'); }}>Home</button>
                                    ) : (
                                        currentPath.split('/').filter(p => p).map((part, index, array) => {
                                            const pathUpToThisPoint = array.slice(0, index + 1).join('/');
                                            return (
                                                <React.Fragment key={index}>
                                                    {index > 0 && <span className="breadcrumb-separator"> &gt; </span>}
                                                    <button
                                                        className="breadcrumb-btn"
                                                        onClick={() => {
                                                            setCurrentPath(pathUpToThisPoint);
                                                            const matchingItem = sidebarItems.find(item => (item.category === 'Home' ? '' : item.category) === pathUpToThisPoint);
                                                            if (matchingItem) {
                                                                setSelectedCategory(matchingItem.category);
                                                            }
                                                        }}
                                                    >
                                                        {part}
                                                    </button>
                                                </React.Fragment>
                                            );
                                        })
                                    )
                                )}
                            </>
                        )}
                    </div>

                    <div className="search-box">
                        <FaSearch />
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Buscar archivos..."
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setShowSuggestions(true);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') performSearch(searchQuery);
                                if (e.key === 'Escape') {
                                    setSearchQuery('');
                                    setSearchResults(null);
                                    setShowSuggestions(false);
                                }
                            }}
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <div className="search-suggestions">
                                {suggestions.map((sug, idx) => (
                                    <div
                                        key={idx}
                                        className="search-suggestion-item"
                                        onClick={() => {
                                            setSearchQuery(sug.name);
                                            performSearch(sug.name);
                                        }}
                                    >
                                        <FaSearch className="suggestion-icon" />
                                        <span>{sug.name}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="action-buttons">
                        <button className="upload-btn" onClick={handleCreateFolder} title="New Folder">
                            <FaFolder size={16} /> New Folder
                        </button>
                        <input type="file" ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileChange} />
                        <button className="upload-btn" onClick={handleUploadClick} title="Upload File">
                            <FaCloudUploadAlt size={16} /> Upload
                        </button>
                    </div>
                </div>

                {/* Error Display */}
                {error && (
                    <div style={{
                        padding: '12px 20px',
                        backgroundColor: '#fee2e2',
                        color: '#dc2626',
                        borderBottom: '1px solid #fecaca',
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 'bold' }}>Error:</span>
                            <span>{error}</span>
                        </div>
                        <button
                            onClick={() => fetchFiles()}
                            style={{
                                padding: '4px 12px',
                                background: '#fff',
                                border: '1px solid #dc2626',
                                color: '#dc2626',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontWeight: '500'
                            }}
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* Body */}
                <div className="explorer-body">
                    <div className="explorer-sidebar">
                        {sidebarItems.map((item, idx) => (
                            <div
                                key={idx}
                                className={`sidebar-item ${selectedCategory === item.category ? 'active' : ''} ${dragOverItem === item.category ? 'drag-over' : ''}`}
                                onClick={() => {
                                    if (item.category === 'RecycleBin' && onRecycleBinOpen) {
                                        onRecycleBinOpen();
                                    } else {
                                        const path = item.category === 'Home' ? '' : item.category;
                                        setSearchResults(null);
                                        setSearchQuery('');
                                        setSelectedCategory(item.category);
                                        setCurrentPath(path);
                                    }
                                }}
                                onDragOver={handleDragOver}
                                onDragEnter={() => setDragOverItem(item.category)}
                                onDragLeave={() => setDragOverItem(null)}
                                onDrop={(e) => handleDropOnSidebar(e, item.category)}
                            >
                                <span className="sidebar-icon">{item.icon}</span>
                                <span>{item.name}</span>
                            </div>
                        ))}
                    </div>
                    <div
                        className="explorer-content"
                        onContextMenu={(e) => handleContextMenu(e, null)}
                        onDragOver={handleDragOver}
                        onDrop={handleDropIntoCurrent}
                    >
                        <div className="content-header">
                            <span>Name</span>
                            <span>Date modified</span>
                            <span>Type</span>
                            <span>Size</span>
                        </div>
                        <div className="files-grid">
                            {uploadProgress > 0 && (
                                <div className="explorer-upload-progress">
                                    <div className="progress-bar-wrapper">
                                        <div
                                            className="progress-bar-fill"
                                            style={{ width: `${uploadProgress}%` }}
                                        />
                                        <span className="progress-text">Sincronizando... {uploadProgress}%</span>
                                    </div>
                                </div>
                            )}
                            {isSearching && <div className="empty-state">Buscando...</div>}
                            {!isSearching && (searchResults || files).length === 0 && (
                                <div className="empty-state">No se encontraron archivos.</div>
                            )}
                            {!isSearching && (searchResults || files).map((file, idx) => (
                                <div
                                    key={idx}
                                    className={`file-item ${dragOverItem === file.path ? 'drag-over' : ''}`}
                                    onClick={() => {
                                        if (searchResults) {
                                            // Optional: highlight in its folder or just open?
                                            // Let's just open/navigate
                                            handleFileClick(file);
                                        } else {
                                            handleFileClick(file);
                                        }
                                    }}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, file)}
                                    onDragOver={file.type === 'folder' ? handleDragOver : null}
                                    onDragEnter={() => file.type === 'folder' && setDragOverItem(file.path)}
                                    onDragLeave={() => setDragOverItem(null)}
                                    onDrop={file.type === 'folder' ? (e) => handleDrop(e, file) : null}
                                    onContextMenu={(e) => handleContextMenu(e, file)}
                                >
                                    <div className="file-icon-large">
                                        {file.type === 'folder' ? (
                                            <FaFolder color="#e8b339" draggable={false} />
                                        ) : (
                                            file.hasThumbnail ? (
                                                <img
                                                    src={`/api/thumbnail?path=${encodeURIComponent(file.path)}`}
                                                    alt={file.name}
                                                    className="file-thumbnail"
                                                    loading="lazy"
                                                    draggable={false}
                                                />
                                            ) : (
                                                <FaFile color="#2b579a" draggable={false} />
                                            )
                                        )}
                                    </div>
                                    <span className="file-name">{file.name}</span>
                                    {searchResults && (
                                        <div className="search-item-path">{file.path}</div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Context Menu */}
                {/* Context Menu - Refactored to use createPortal for stable positioning */}
                {contextMenu && createPortal(
                    <div
                        className="context-menu"
                        style={{
                            top: `${contextMenu.y}px`,
                            left: `${contextMenu.x}px`
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onContextMenu={(e) => e.preventDefault()}
                    >
                        {contextMenu.file ? (
                            <>
                                <div className="context-menu-item" onClick={handleCopy}>
                                    <span className="menu-icon">📋</span> Copy
                                </div>
                                <div className="context-menu-item" onClick={handleCut}>
                                    <span className="menu-icon">✂️</span> Cut
                                </div>
                                {clipboard && (
                                    <div className="context-menu-item" onClick={handlePaste}>
                                        <span className="menu-icon">📄</span> Paste
                                    </div>
                                )}
                                <div className="context-menu-separator" />
                                <div className="context-menu-item delete" onClick={handleDelete}>
                                    <span className="menu-icon">🗑️</span> Delete
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="context-menu-item" onClick={() => { handleCreateFolder(); closeContextMenu(); }}>
                                    <span className="menu-icon">📁</span> New Folder
                                </div>
                                <div className="context-menu-item" onClick={() => { fetchFiles(); closeContextMenu(); }}>
                                    <span className="menu-icon">🔄</span> Refresh
                                </div>
                                {clipboard && (
                                    <>
                                        <div className="context-menu-separator" />
                                        <div className="context-menu-item" onClick={handlePaste}>
                                            <span className="menu-icon">📄</span> Paste
                                        </div>
                                    </>
                                )}
                            </>
                        )}
                    </div>,
                    document.body
                )}

                {/* Custom Modal for Folder Creation */}
                {showModal && (
                    <div className="modal-overlay" onClick={handleCancelModal}>
                        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-header">
                                <h3>Nueva Carpeta</h3>
                            </div>
                            <div className="modal-body">
                                <label htmlFor="folder-name-input">Nombre de la carpeta:</label>
                                <input
                                    id="folder-name-input"
                                    ref={folderInputRef}
                                    type="text"
                                    value={folderName}
                                    onChange={(e) => setFolderName(e.target.value)}
                                    onKeyDown={handleModalKeyPress}
                                    placeholder="Ingrese el nombre..."
                                    autoFocus
                                />
                            </div>
                            <div className="modal-footer">
                                <button className="modal-btn cancel-btn" onClick={handleCancelModal}>
                                    Cancelar
                                </button>
                                <button
                                    className="modal-btn confirm-btn"
                                    onClick={handleConfirmCreateFolder}
                                    disabled={!folderName.trim()}
                                >
                                    Crear
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </Window >
    );
});

FileExplorer.displayName = 'FileExplorer';

export default FileExplorer;
