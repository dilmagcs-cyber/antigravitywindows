import React from 'react';
import { createPortal } from 'react-dom';
import { FaTrash, FaDesktop, FaFolder, FaEdge, FaChrome, FaCode, FaComments, FaCamera, FaCalculator, FaVideo, FaStickyNote, FaCalendarAlt, FaPlus, FaTerminal, FaGlobe, FaPencilAlt, FaMapMarkedAlt } from 'react-icons/fa';
import './Desktop.css';

const ICON_MAP = {
    trash: <FaTrash />,
    desktop: <FaDesktop />,
    folder: <FaFolder color="#e8b339" />,
    edge: <FaEdge color="#0078d4" />,
    chrome: <FaChrome color="#ea4335" />,
    code: <FaCode color="#0078d4" />,
    comments: <FaComments color="#25D366" />,
    camera: <FaCamera color="#4CAF50" />,
    calculator: <FaCalculator color="#0078d4" />,
    video: <FaVideo color="#a32f2f" />,
    sticky: <FaStickyNote color="#f1c40f" />,
    calendar: <FaCalendarAlt color="#0078d4" />,
    terminal: <FaTerminal color="#333" />,
    browser: <FaGlobe color="#4285F4" />,
    paint: <FaPencilAlt color="#ff6b6b" />,
    map: <FaMapMarkedAlt color="#4CAF50" />
};

const ALL_AVAILABLE_APPS = [
    { name: 'Recycle Bin', iconKey: 'trash', color: '#ccc', action: 'recycleBin' },
    { name: 'This PC', iconKey: 'desktop', color: '#333', action: 'explorer' },
    { name: 'Documents', iconKey: 'folder', color: '#e8b339', action: 'explorer' },
    { name: 'Chat', iconKey: 'comments', color: '#25D366', action: 'chat' },
    { name: 'Camera', iconKey: 'camera', color: '#4CAF50', action: 'camera' },
    { name: 'Calculator', iconKey: 'calculator', color: '#0078d4', action: 'calculator' },
    { name: 'Video Player', iconKey: 'video', color: '#a32f2f', action: 'videoPlayer' },
    { name: 'Notepad', iconKey: 'sticky', color: '#f1c40f', action: 'notepad' },
    { name: 'Calendar', iconKey: 'calendar', color: '#0078d4', action: 'calendar' },
    { name: 'System Log', iconKey: 'terminal', color: '#333', action: 'notificationCenter', isSystem: true },
    { name: 'Browser', iconKey: 'browser', color: '#4285F4', action: 'browserSearch' },
    { name: 'Paint', iconKey: 'paint', color: '#ff6b6b', action: 'paint' },
    { name: 'World Map', iconKey: 'map', color: '#4CAF50', action: 'map' },
];

const DEFAULT_ICONS = [
    { id: 'recycleBin', name: 'Recycle Bin', iconKey: 'trash', color: '#ccc', action: 'recycleBin' },
    { id: 'thisPC', name: 'This PC', iconKey: 'desktop', color: '#333', action: 'explorer' },
    { id: 'documents', name: 'Documents', iconKey: 'folder', color: '#e8b339', action: 'explorer' },
    { id: 'chat', name: 'Chat', iconKey: 'comments', color: '#25D366', action: 'chat' },
    { id: 'camera', name: 'Camera', iconKey: 'camera', color: '#4CAF50', action: 'camera' },
    { id: 'browser', name: 'Browser', iconKey: 'browser', color: '#4285F4', action: 'browserSearch' },
    { id: 'paint', name: 'Paint', iconKey: 'paint', color: '#ff6b6b', action: 'paint' },
    { id: 'map', name: 'World Map', iconKey: 'map', color: '#4CAF50', action: 'map' },
];

const Desktop = ({ onIconDoubleClick, onChatOpen, onCameraOpen, onCalculatorOpen, onVideoPlayerOpen, onNotepadOpen, onCalendarOpen, onNotificationCenterOpen, onRecycleBinOpen, onBrowserSearchOpen, onPaintOpen, onMapOpen, isTaskbarHidden, toggleTaskbar }) => {
    const [icons, setIcons] = React.useState(() => {
        const saved = localStorage.getItem('desktop_icons');
        return saved ? JSON.parse(saved) : DEFAULT_ICONS;
    });
    const [contextMenu, setContextMenu] = React.useState(null);
    const [selectedIcon, setSelectedIcon] = React.useState(null);
    const [showShortcutsMenu, setShowShortcutsMenu] = React.useState(false);

    React.useEffect(() => {
        localStorage.setItem('desktop_icons', JSON.stringify(icons));
    }, [icons]);

    const handleIconClick = (id) => {
        setSelectedIcon(id);
        setContextMenu(null);
    };

    const handleDoubleClick = (icon) => {
        if (icon.action === 'explorer' && onIconDoubleClick) {
            onIconDoubleClick();
        } else if (icon.action === 'chat' && onChatOpen) {
            onChatOpen();
        } else if (icon.action === 'camera' && onCameraOpen) {
            onCameraOpen();
        } else if (icon.action === 'calculator' && onCalculatorOpen) {
            onCalculatorOpen();
        } else if (icon.action === 'calendar' && onCalendarOpen) {
            onCalendarOpen();
        } else if (icon.action === 'videoPlayer' && onVideoPlayerOpen) {
            onVideoPlayerOpen();
        } else if (icon.action === 'notepad' && onNotepadOpen) {
            onNotepadOpen();
        } else if (icon.action === 'recycleBin' && onRecycleBinOpen) {
            onRecycleBinOpen();
        } else if (icon.action === 'notificationCenter' && onNotificationCenterOpen) {
            onNotificationCenterOpen();
        } else if (icon.action === 'browserSearch' && onBrowserSearchOpen) {
            onBrowserSearchOpen();
        } else if (icon.action === 'paint' && onPaintOpen) {
            onPaintOpen();
        } else if (icon.action === 'map' && onMapOpen) {
            onMapOpen();
        } else {
            alert(`Opening ${icon.name}...`);
        }
        setContextMenu(null);
    };

    const handleBackgroundClick = (e) => {
        // Only close menu or clear selection on left click
        if (e.button !== 0) return;

        if (e.target.className === 'desktop') {
            setSelectedIcon(null);
        }
        setContextMenu(null);
    };

    const handleContextMenu = (e) => {
        e.preventDefault();
        e.stopPropagation(); // Prevent bubbling just in case

        const iconElement = e.target.closest('.desktop-icon');
        if (iconElement) {
            const iconId = iconElement.getAttribute('data-id');
            const icon = icons.find(i => i.id === iconId);
            setContextMenu({ x: e.clientX, y: e.clientY, icon: icon });
        } else {
            setContextMenu({ x: e.clientX, y: e.clientY, isDesktop: true });
        }
        setShowShortcutsMenu(false);
    };

    const handleCreateShortcut = (app) => {
        const newId = `shortcut_${Date.now()}`;
        setIcons(prev => [...prev, { ...app, id: newId }]);
        setContextMenu(null);
    };

    const handleDeleteShortcut = (id) => {
        setIcons(prev => prev.filter(icon => icon.id !== id));
        setContextMenu(null);
    };

    const handleToggleTaskbar = () => {
        if (toggleTaskbar) toggleTaskbar();
        setContextMenu(null);
    };

    return (
        <div className="desktop" onClick={handleBackgroundClick} onContextMenu={handleContextMenu}>
            <div className="desktop-icons-container">
                {icons.map((icon) => (
                    <div
                        key={icon.id}
                        data-id={icon.id}
                        className={`desktop-icon ${selectedIcon === icon.id ? 'selected' : ''} ${icon.isSystem ? 'system-init' : ''}`}
                        onClick={(e) => { e.stopPropagation(); handleIconClick(icon.id); }}
                        onDoubleClick={() => handleDoubleClick(icon)}
                        draggable
                        onDragStart={(e) => {
                            e.dataTransfer.setData('application/json', JSON.stringify({
                                name: icon.name,
                                type: 'app',
                                action: icon.action,
                                id: icon.id,
                                path: icon.name // Symbolic path
                            }));
                        }}
                        onContextMenu={(e) => {
                            e.stopPropagation();
                            handleContextMenu(e);
                        }}
                    >
                        <div className="desktop-icon-img" style={{ color: icon.color }}>
                            {ICON_MAP[icon.iconKey]}
                        </div>
                        <span className="desktop-icon-name">{icon.name}</span>
                    </div>
                ))}
            </div>

            {contextMenu && createPortal(
                <div
                    className="context-menu"
                    onClick={(e) => e.stopPropagation()}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                    }}
                    style={{
                        position: 'fixed',
                        top: contextMenu.y,
                        left: contextMenu.x,
                        background: 'rgba(26, 10, 10, 0.95)',
                        backdropFilter: 'blur(10px)',
                        padding: '5px 0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.8)',
                        zIndex: 10000,
                        minWidth: '220px',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'visible'
                    }}
                >
                    {contextMenu.isDesktop ? (
                        <>
                            <div
                                className="context-menu-item"
                                onMouseEnter={() => setShowShortcutsMenu(true)}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowShortcutsMenu(!showShortcutsMenu);
                                }}
                                style={{
                                    padding: '8px 15px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '10px',
                                    color: '#f5f5f5',
                                    position: 'relative'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <FaPlus size={12} />
                                    Crear Acceso Directo
                                </div>
                                <span style={{ transform: showShortcutsMenu ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>&gt;</span>

                                {showShortcutsMenu && (
                                    <div
                                        className="submenu"
                                        style={{
                                            position: 'absolute',
                                            left: (contextMenu.x + 400 > window.innerWidth) ? '-182px' : '100%',
                                            top: 0,
                                            background: 'rgba(26, 10, 10, 0.98)',
                                            backdropFilter: 'blur(10px)',
                                            borderRadius: '5px',
                                            padding: '5px 0',
                                            boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
                                            border: '1px solid rgba(255, 255, 255, 0.1)',
                                            minWidth: '180px'
                                        }}
                                    >
                                        {ALL_AVAILABLE_APPS.filter(app => !icons.some(i => i.action === app.action && i.name === app.name)).map((app, idx) => (
                                            <div
                                                key={idx}
                                                className="context-menu-item"
                                                onClick={() => handleCreateShortcut(app)}
                                                style={{
                                                    padding: '8px 15px',
                                                    cursor: 'pointer',
                                                    fontSize: '13px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '10px',
                                                    color: '#f5f5f5'
                                                }}
                                                onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(255, 60, 60, 0.2)'}
                                                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                                            >
                                                {ICON_MAP[app.iconKey]}
                                                {app.name}
                                            </div>
                                        ))}
                                        {ALL_AVAILABLE_APPS.filter(app => !icons.some(i => i.action === app.action && i.name === app.name)).length === 0 && (
                                            <div style={{ padding: '8px 15px', color: '#888', fontSize: '12px' }}>Todos los iconos añadidos</div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div
                                className="context-menu-item"
                                onClick={handleToggleTaskbar}
                                onMouseEnter={(e) => {
                                    e.target.style.backgroundColor = 'rgba(255, 60, 60, 0.2)';
                                    setShowShortcutsMenu(false);
                                }}
                                style={{
                                    padding: '8px 15px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    color: '#f5f5f5'
                                }}
                                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                            >
                                {isTaskbarHidden ? 'Show Taskbar' : 'Hide Taskbar'}
                            </div>
                            <div
                                className="context-menu-item"
                                onClick={() => { setIcons(DEFAULT_ICONS); setContextMenu(null); }}
                                onMouseEnter={(e) => {
                                    e.target.style.backgroundColor = 'rgba(255, 60, 60, 0.2)';
                                    setShowShortcutsMenu(false);
                                }}
                                style={{
                                    padding: '8px 15px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    color: '#f5f5f5',
                                    borderTop: '1px solid rgba(255,255,255,0.1)',
                                    marginTop: '5px'
                                }}
                                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                            >
                                Restaurar Iconos por Defecto
                            </div>
                        </>
                    ) : (
                        <>
                            <div
                                className="context-menu-item"
                                onClick={() => handleDoubleClick(contextMenu.icon)}
                                style={{
                                    padding: '8px 15px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    fontWeight: 'bold',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    color: '#f5f5f5'
                                }}
                                onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(255, 60, 60, 0.2)'}
                                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                            >
                                Abrir
                            </div>
                            <div
                                className="context-menu-item"
                                onClick={() => handleDeleteShortcut(contextMenu.icon.id)}
                                style={{
                                    padding: '8px 15px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    color: '#ff4444'
                                }}
                                onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(255, 60, 60, 0.2)'}
                                onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                            >
                                Eliminar Acceso Directo
                            </div>
                        </>
                    )}
                </div>,
                document.body
            )}
        </div>
    );
};

export default Desktop;
