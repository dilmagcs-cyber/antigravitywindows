import React from 'react';
import { FaSearch, FaPowerOff, FaUserCircle, FaEdge, FaStore, FaSpotify, FaDiscord, FaGithub, FaChrome, FaCode, FaCalculator, FaCalendarAlt, FaCamera, FaCog, FaTwitter, FaComments, FaFolder, FaVideo, FaTerminal, FaStickyNote, FaFileAlt, FaArrowLeft, FaGlobe, FaPencilAlt, FaSun, FaMoon, FaMapMarkedAlt } from 'react-icons/fa';
import { SiNotion, SiNetflix } from 'react-icons/si';
import { useRecentFiles } from '../contexts/RecentFilesContext';
import './StartMenu.css';

const StartMenu = ({
    isOpen,
    onExplorerOpen,
    onChatOpen,
    onCameraOpen,
    onCalculatorOpen,
    onVideoPlayerOpen,
    onNotificationCenterOpen,
    onNotepadOpen,
    onCalendarOpen,
    onBrowserSearchOpen,
    onPaintOpen,
    onMapOpen,
    onFileClick,
    onClose,
    isInstallable,
    onInstallApp,
    isLightMode,
    onThemeToggle
}) => {
    const { recentFiles, clearRecentFiles } = useRecentFiles();
    const [showMoreRecommended, setShowMoreRecommended] = React.useState(false);
    const [showPowerMenu, setShowPowerMenu] = React.useState(false);

    // Reset view when menu closes
    React.useEffect(() => {
        if (!isOpen) {
            setShowMoreRecommended(false);
            setShowPowerMenu(false);
        }
    }, [isOpen]);

    const handleShutDown = () => {
        if (window.confirm('¿Estás seguro de que quieres apagar el sistema? (Esto limpiará la memoria)')) {
            localStorage.removeItem('antigravity_desktop_state');
            // Notify parent to shut down
            window.dispatchEvent(new CustomEvent('antigravity_shutdown'));
            onClose();
        }
    };

    const handleRestart = () => {
        if (window.confirm('¿Estás seguro de que quieres reiniciar el sistema? (Esto limpiará la memoria)')) {
            localStorage.removeItem('antigravity_desktop_state');
            window.location.reload();
        }
    };

    // Fix for serialized JSX objects in localStorage
    React.useEffect(() => {
        const hasCorruptedData = recentFiles.some(f => typeof f.icon === 'object' && f.icon !== null && !f.icon.$$typeof);
        if (hasCorruptedData) {
            console.warn('Wiping corrupted recent files data...');
            clearRecentFiles();
        }
    }, [recentFiles, clearRecentFiles]);

    const getIcon = (fileName) => {
        const ext = fileName.split('.').pop().toLowerCase();
        if (ext === 'txt') return <div className="rec-icon" style={{ backgroundColor: '#f1c40f' }}><FaStickyNote /></div>;
        if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) return <div className="rec-icon" style={{ backgroundColor: '#4CAF50' }}><FaTerminal /></div>;
        if (['mp4', 'webm'].includes(ext)) return <div className="rec-icon" style={{ backgroundColor: '#a32f2f' }}><FaVideo /></div>;
        return <div className="rec-icon"><FaFileAlt /></div>;
    };

    const pinnedApps = [
        { name: 'Edge', icon: <FaEdge color="#0078d4" /> },
        { name: 'File Explorer', icon: <FaFolder color="#e8b339" />, action: onExplorerOpen },
        { name: 'Chat', icon: <FaComments color="#25D366" />, action: onChatOpen },
        { name: 'Camera', icon: <FaCamera color="#4CAF50" />, action: onCameraOpen },
        { name: 'Store', icon: <FaStore color="#0078d4" /> },
        { name: 'Settings', icon: <FaCog color="#666" /> },
        { name: 'Calculator', icon: <FaCalculator color="#333" />, action: onCalculatorOpen },
        { name: 'Notepad', icon: <FaStickyNote color="#f1c40f" />, action: onNotepadOpen },
        { name: 'Video Player', icon: <FaVideo color="#a32f2f" />, action: onVideoPlayerOpen },
        { name: 'Spotify', icon: <FaSpotify color="#1db954" /> },
        { name: 'Netflix', icon: <SiNetflix color="#e50914" /> },
        { name: 'Discord', icon: <FaDiscord color="#5865F2" /> },
        { name: 'VS Code', icon: <FaCode color="#0078d4" /> },
        { name: 'GitHub', icon: <FaGithub color="#333" /> },
        { name: 'Twitter', icon: <FaTwitter color="#1da1f2" /> },
        { name: 'Chrome', icon: <FaChrome color="#ea4335" /> },
        { name: 'Notion', icon: <SiNotion color="#000" /> },
        { name: 'Calendar', icon: <FaCalendarAlt color="#0078d4" />, action: onCalendarOpen },
        { name: 'Browser', icon: <FaGlobe color="#4285F4" />, action: onBrowserSearchOpen },
        { name: 'Paint', icon: <FaPencilAlt color="#ff6b6b" />, action: onPaintOpen },
        { name: 'World Map', icon: <FaMapMarkedAlt color="#4CAF50" />, action: onMapOpen },
        { name: 'Log de Sistema', icon: <FaTerminal color="#333" />, action: onNotificationCenterOpen, isSystem: true },
    ];

    if (isInstallable) {
        pinnedApps.push({ name: 'Instalar Web', icon: <FaArrowLeft style={{ transform: 'rotate(-90deg)' }} color="#0078d4" />, action: onInstallApp });
    }

    const handleAppClick = (action) => {
        if (action) {
            action();
            onClose();
        }
    };

    const formatRelativeTime = (isoString) => {
        const date = new Date(isoString);
        const now = new Date();
        const diffInMs = now - date;
        const diffInMins = Math.floor(diffInMs / (1000 * 60));
        const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));

        if (diffInMins < 1) return 'Just now';
        if (diffInMins < 60) return `${diffInMins}m ago`;
        if (diffInHours < 24) return `${diffInHours}h ago`;
        return date.toLocaleDateString();
    };

    const recommended = recentFiles.length > 0 ? recentFiles.map(file => ({
        name: file.name,
        time: formatRelativeTime(file.timestamp),
        icon: getIcon(file.name),
        original: file
    })) : [
        { name: 'Get Started', time: 'Welcome to Windows', icon: <div className="rec-icon">★</div> },
    ];

    return (
        <div className={`start-menu ${isOpen ? 'open' : ''}`}>
            <div className="search-bar-container">
                <div className="search-bar" onClick={() => handleAppClick(onBrowserSearchOpen)}>
                    <FaSearch className="search-icon" />
                    <input type="text" placeholder="Type here to search" readOnly />
                </div>
            </div>

            <div className={`start-menu-body ${showMoreRecommended ? 'showing-more' : ''}`}>
                {!showMoreRecommended ? (
                    <>
                        <div className="pinned-section">
                            <div className="section-header">
                                <span>Pinned</span>
                                <button className="all-apps-btn">All apps &gt;</button>
                            </div>
                            <div className="pinned-grid">
                                {pinnedApps.map((app, index) => (
                                    <div key={index} className={`pinned-app ${app.isSystem ? 'system-init' : ''}`} onClick={() => handleAppClick(app.action)}>
                                        <div className="app-icon">{app.icon}</div>
                                        <span className="app-name">{app.name}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="pagination-dots">
                                <div className="dot active"></div>
                                <div className="dot"></div>
                            </div>
                        </div>

                        <div className="recommended-section">
                            <div className="section-header">
                                <span>Recommended</span>
                                <button className="more-btn" onClick={() => setShowMoreRecommended(true)}>More &gt;</button>
                            </div>
                            <div className="recommended-grid">
                                {recommended.slice(0, 6).map((item, index) => (
                                    <div key={index} className="recommended-item" onClick={() => item.original && onFileClick(item.original)}>
                                        <div className="rec-icon-container">{item.icon}</div>
                                        <div className="rec-details">
                                            <span className="rec-name">{item.name}</span>
                                            <span className="rec-time">{item.time}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="expanded-section">
                        <div className="section-header expanded">
                            <button className="back-btn" onClick={() => setShowMoreRecommended(false)}>
                                <FaArrowLeft /> Back
                            </button>
                            <span>Recommended</span>
                        </div>
                        <div className="recommended-grid expanded">
                            {recommended.map((item, index) => (
                                <div key={index} className="recommended-item" onClick={() => item.original && onFileClick(item.original)}>
                                    <div className="rec-icon-container">{item.icon}</div>
                                    <div className="rec-details">
                                        <span className="rec-name">{item.name}</span>
                                        <span className="rec-time">{item.time}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="start-footer">
                <div className="user-profile">
                    <FaUserCircle size={30} color="#666" />
                    <span>User</span>
                </div>
                <div className="start-footer-right">
                    <div
                        className="theme-toggle-btn"
                        onClick={onThemeToggle}
                        title={isLightMode ? "Cambiar a Modo Oscuro" : "Cambiar a Modo Claro"}
                    >
                        {isLightMode ? <FaMoon size={18} color="#666" /> : <FaSun size={18} color="#f1c40f" />}
                    </div>
                    <div className="power-btn-container">
                        {showPowerMenu && (
                            <div className="power-menu">
                                <div className="power-menu-item" onClick={handleRestart}>
                                    <FaPowerOff />
                                    <span>Reiniciar</span>
                                </div>
                                <div className="power-menu-item" onClick={handleShutDown}>
                                    <FaPowerOff />
                                    <span>Apagar</span>
                                </div>
                            </div>
                        )}
                        <div className="power-btn" onClick={() => setShowPowerMenu(!showPowerMenu)}>
                            <FaPowerOff size={18} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StartMenu;
