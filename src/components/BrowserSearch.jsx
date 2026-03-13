import React, { useState, useRef, useEffect } from 'react';
import Window from './Window';
import {
    FaSearch, FaGlobe, FaFile, FaImage, FaVideo,
    FaMusic, FaFilePdf, FaFileWord, FaFileExcel, FaFileArchive
} from 'react-icons/fa';
import { useRecentFiles } from '../contexts/RecentFilesContext';
import { useNotifications } from '../contexts/NotificationContext';
import './BrowserSearch.css';

const BrowserSearch = ({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown, onMaximizeChange }) => {
    const [query, setQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [results, setResults] = useState([]);
    const [searchTime, setSearchTime] = useState(0);
    const [isWindowMaximized, setIsWindowMaximized] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef(null);

    const { addRecentFile } = useRecentFiles();
    const { addNotification } = useNotifications();

    // Reset when window opens
    useEffect(() => {
        if (isOpen && !hasSearched) {
            setQuery('');
            setResults([]);
            setSuggestions([]);
            setShowSuggestions(false);
            setHasSearched(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    // Live search for suggestions
    useEffect(() => {
        if (!query.trim()) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        const fetchSuggestions = async () => {
            try {
                const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
                if (response.ok) {
                    const data = await response.json();
                    setSuggestions(data.slice(0, 8)); // top 8 suggestions
                    setShowSuggestions(true);
                }
            } catch (err) {
                console.error(err);
            }
        };

        const timeoutId = setTimeout(fetchSuggestions, 150);
        return () => clearTimeout(timeoutId);
    }, [query]);

    const performSearch = async (searchQuery) => {
        if (!searchQuery.trim()) {
            setResults([]);
            setHasSearched(false);
            return;
        }

        setIsSearching(true);
        setHasSearched(true);
        const startTime = performance.now();

        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
            if (response.ok) {
                const data = await response.json();
                setResults(data);
            } else {
                setResults([]);
            }
        } catch (error) {
            console.error("Search error:", error);
            setResults([]);
        } finally {
            const endTime = performance.now();
            setSearchTime(((endTime - startTime) / 1000).toFixed(2));
            setIsSearching(false);
        }
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        performSearch(query);
    };

    const handleFileClick = (file) => {
        const filePath = file.path || file.name;
        const pathParts = filePath.split('/').filter(part => part).map(part => encodeURIComponent(part));
        const url = `/uploads/${pathParts.join('/')}`;
        const newWindow = window.open(url, '_blank');

        if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
            addNotification('warning', 'Pop-up bloqueado', 'Por favor permite pestañas nuevas para abrir archivos');
        }

        addRecentFile({
            name: file.name,
            path: filePath,
            type: 'file'
        });
    };

    const getFileIcon = (file) => {
        const name = file.name.toLowerCase();
        if (name.endsWith('.pdf')) return <FaFilePdf color="#ea4335" />;
        if (name.endsWith('.doc') || name.endsWith('.docx')) return <FaFileWord color="#4285f4" />;
        if (name.endsWith('.xls') || name.endsWith('.xlsx')) return <FaFileExcel color="#34a853" />;
        if (name.endsWith('.zip') || name.endsWith('.rar')) return <FaFileArchive color="#fbbc05" />;
        if (name.endsWith('.mp4') || name.endsWith('.mkv') || name.endsWith('.avi') || name.endsWith('.webm')) return <FaVideo color="#ea4335" />;
        if (name.endsWith('.mp3') || name.endsWith('.wav') || name.endsWith('.ogg')) return <FaMusic color="#fbbc05" />;

        return <FaFile color="#9aa0a6" />;
    };

    const formatSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const renderHome = () => (
        <div className="browser-home" onClick={() => setShowSuggestions(false)}>
            <div className="browser-logo">
                <span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span>
            </div>

            <div className={`browser-search-wrapper ${showSuggestions && suggestions.length > 0 ? 'showing-suggestions' : ''}`}>
                <form onSubmit={handleFormSubmit} className="browser-search-box">
                    <FaSearch className="browser-search-icon" />
                    <input
                        ref={inputRef}
                        type="text"
                        className="browser-search-input"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setShowSuggestions(true);
                        }}
                        onFocus={() => { if (query.trim()) setShowSuggestions(true); }}
                        placeholder="Search files or type a name"
                    />
                </form>

                {showSuggestions && suggestions.length > 0 && (
                    <div className="browser-suggestions">
                        {suggestions.map((sug, idx) => (
                            <div
                                key={idx}
                                className="browser-suggestion-item"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setQuery(sug.name);
                                    performSearch(sug.name);
                                    setShowSuggestions(false);
                                }}
                            >
                                <FaSearch className="browser-suggestion-icon" />
                                <span>{sug.name}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="browser-buttons">
                <button type="button" className="browser-btn" onClick={() => performSearch(query)}>Google Search</button>
                <button type="button" className="browser-btn" onClick={(e) => {
                    if (suggestions.length > 0) {
                        handleFileClick(suggestions[0]);
                    } else {
                        performSearch(query);
                    }
                }}>I'm Feeling Lucky</button>
            </div>
        </div>
    );

    const renderResults = () => (
        <div className="browser-results-view">
            <div className="browser-top-bar">
                <div className="browser-top-logo" onClick={() => setHasSearched(false)}>
                    <span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span>
                </div>
                <form onSubmit={handleFormSubmit} className="browser-search-box-small">
                    <FaSearch className="browser-search-icon" />
                    <input
                        type="text"
                        className="browser-search-input"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </form>
            </div>

            <div className="browser-results-container">
                {isSearching ? (
                    <div className="browser-search-loading">
                        <div className="browser-search-spinner"></div>
                        Searching your files...
                    </div>
                ) : (
                    <>
                        <div className="browser-results-stats">
                            About {results.length} results ({searchTime} seconds)
                        </div>

                        {results.length === 0 ? (
                            <div className="browser-result-item">
                                <p style={{ color: '#e8eaed', fontSize: '16px' }}>Your search - <b>{query}</b> - did not match any files.</p>
                                <p style={{ color: '#9aa0a6', marginTop: '10px' }}>Suggestions:</p>
                                <ul style={{ color: '#9aa0a6', marginLeft: '20px', marginTop: '5px' }}>
                                    <li>Make sure all words are spelled correctly.</li>
                                    <li>Try different keywords.</li>
                                    <li>Try more general keywords.</li>
                                </ul>
                            </div>
                        ) : (
                            results.map((file, idx) => (
                                <div key={idx} className="browser-result-item">
                                    <div className="browser-result-path">
                                        <div className="browser-result-path-text">
                                            This PC › {file.path.split('/').join(' › ')}
                                        </div>
                                    </div>
                                    <div className="browser-result-title" onClick={() => handleFileClick(file)}>
                                        {file.hasThumbnail ? (
                                            <img src={`/api/thumbnail?path=${encodeURIComponent(file.path)}`} alt={file.name} className="browser-result-thumbnail" />
                                        ) : (
                                            <div className="browser-result-icon">
                                                {getFileIcon(file)}
                                            </div>
                                        )}
                                        <h3>{file.name}</h3>
                                    </div>
                                    <div className="browser-result-snippet">
                                        <b>Size:</b> {formatSize(file.size)} - <b>Modified:</b> {new Date(file.date).toLocaleDateString()}
                                    </div>
                                </div>
                            ))
                        )}
                    </>
                )}
            </div>
        </div>
    );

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
            title={hasSearched ? `${query} - Google Search` : "Google"}
            icon={<FaGlobe color="#4285F4" />}
            defaultWidth={900}
            defaultHeight={600}
            minWidth={400}
            minHeight={300}
            className="browser-search-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            {!hasSearched ? renderHome() : renderResults()}
        </Window>
    );
};

export default BrowserSearch;
