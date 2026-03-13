import React from 'react';
import { FaWindows, FaSearch, FaRegCommentDots, FaEdge, FaFolder, FaStore, FaCamera, FaCalculator, FaVideo } from 'react-icons/fa';
import { BsChevronDown } from 'react-icons/bs';
import './FloatingTaskbar.css';

const FloatingTaskbar = ({ 
    isVisible, 
    onStartClick, 
    onExplorerClick, 
    isExplorerOpen, 
    onChatClick, 
    isChatOpen, 
    onCameraClick, 
    isCameraOpen, 
    onCalculatorClick, 
    isCalculatorOpen, 
    onVideoPlayerClick, 
    isVideoPlayerOpen 
}) => {
    if (!isVisible) return null;

    return (
        <div className="floating-taskbar">
            {/* Start Button */}
            <div className="floating-taskbar-icon" onClick={onStartClick} title="Start">
                <FaWindows size={20} color="#0078d4" />
            </div>
            
            {/* Search */}
            <div className="floating-taskbar-icon" title="Search">
                <FaSearch size={18} />
            </div>
            
            {/* Task View */}
            <div className="floating-taskbar-icon" title="Task View">
                <div className="task-view-icon-small"></div>
            </div>
            
            {/* Application Icons */}
            <div 
                className={`floating-taskbar-icon ${isChatOpen ? 'active-app' : ''}`}
                onClick={onChatClick}
                title="Chat"
            >
                <FaRegCommentDots size={20} />
            </div>
            
            <div 
                className={`floating-taskbar-icon ${isExplorerOpen ? 'active-app' : ''}`}
                onClick={onExplorerClick}
                title="File Explorer"
            >
                <FaFolder size={20} color="#e8b339" />
            </div>
            
            <div 
                className={`floating-taskbar-icon ${isCameraOpen ? 'active-app' : ''}`}
                onClick={onCameraClick}
                title="Camera"
            >
                <FaCamera size={20} color="#4CAF50" />
            </div>
            
            <div 
                className={`floating-taskbar-icon ${isCalculatorOpen ? 'active-app' : ''}`}
                onClick={onCalculatorClick}
                title="Calculator"
            >
                <FaCalculator size={20} color="#0078d4" />
            </div>
            
            <div 
                className={`floating-taskbar-icon ${isVideoPlayerOpen ? 'active-app' : ''}`}
                onClick={onVideoPlayerClick}
                title="Video Player"
            >
                <FaVideo size={20} color="#a32f2f" />
            </div>
            
            {/* External Apps */}
            <div className="floating-taskbar-icon" title="Microsoft Edge">
                <FaEdge size={20} color="#0078d4" />
            </div>
            
            <div className="floating-taskbar-icon" title="Microsoft Store">
                <FaStore size={20} />
            </div>
            
            {/* Collapse Button */}
            <div className="floating-taskbar-icon collapse-btn" title="Collapse">
                <BsChevronDown size={16} />
            </div>
        </div>
    );
};

export default FloatingTaskbar;