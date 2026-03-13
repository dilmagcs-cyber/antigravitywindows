import React from 'react';
import './TaskView.css';

const TaskView = ({ isOpen, openApps, onSelectApp, onClose }) => {
    if (!isOpen) return null;

    return (
        <div className="task-view-overlay" onClick={onClose}>
            <div className="task-view-container" onClick={(e) => e.stopPropagation()}>
                <div className="task-view-header">
                    <h2>Aplicaciones Abiertas</h2>
                    <button className="task-view-close" onClick={onClose}>✕</button>
                </div>

                <div className="task-view-grid">
                    {openApps.length > 0 ? (
                        openApps.map((app) => (
                            <div
                                key={app.id}
                                className="task-view-card"
                                onClick={() => onSelectApp(app.id)}
                            >
                                <div className="task-view-card-icon" style={{ color: app.color }}>
                                    {app.icon}
                                </div>
                                <div className="task-view-card-info">
                                    <span className="task-view-app-name">{app.name}</span>
                                    <span className="task-view-status">
                                        {app.isMinimized ? 'Minimizada' : 'En primer plano'}
                                    </span>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="task-view-empty">
                            <p>No hay aplicaciones abiertas</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TaskView;
