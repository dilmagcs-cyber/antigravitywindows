import React, { useState, useEffect } from 'react';
import Window from './Window';
import { FaStickyNote, FaSave, FaTrash, FaFolderOpen } from 'react-icons/fa';
import { useRecentFiles } from '../contexts/RecentFilesContext';
import { useNotifications } from '../contexts/NotificationContext';
import './Notepad.css';

const Notepad = ({ isOpen, onClose, isMinimized, onMinimize, onMaximizeChange, style, onMouseDown }) => {
    const [content, setContent] = useState('');
    const [fileName, setFileName] = useState('nota.txt');
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });
    const { addRecentFile } = useRecentFiles();
    const { addNotification } = useNotifications();

    // Clear message after 3 seconds
    useEffect(() => {
        if (message.text) {
            const timer = setTimeout(() => setMessage({ text: '', type: '' }), 3000);
            return () => clearTimeout(timer);
        }
    }, [message]);

    const handleSave = async () => {
        if (!fileName.trim()) {
            setMessage({ text: 'Por favor ingrese un nombre de archivo', type: 'error' });
            return;
        }

        setIsSaving(true);
        try {
            // Ensure .txt extension if not provided
            let finalName = fileName.trim();
            if (!finalName.toLowerCase().endsWith('.txt')) {
                finalName += '.txt';
            }

            const response = await fetch('/api/save-text', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: 'Documents/block de notas',
                    name: finalName,
                    content: content
                })
            });

            if (response.ok) {
                setMessage({ text: 'Archivo guardado correctamente en Documentos/block de notas', type: 'success' });
                addNotification('create', finalName, 'Documents/block de notas');
            } else {
                const data = await response.json();
                setMessage({ text: `Error: ${data.error}`, type: 'error' });
                addNotification('error', `Error al guardar: ${data.error}`, 'Notepad');
            }
        } catch (error) {
            setMessage({ text: 'Error de red al guardar', type: 'error' });
            addNotification('error', 'Error de red al guardar', 'Notepad');
        } finally {
            setIsSaving(false);
            if (content.trim()) {
                addRecentFile({
                    name: fileName.endsWith('.txt') ? fileName : fileName + '.txt',
                    path: 'Documents/block de notas/' + fileName,
                    type: 'file'
                });
            }
        }
    };

    const handleClear = () => {
        if (window.confirm('¿Estás seguro de que deseas borrar todo el contenido?')) {
            setContent('');
        }
    };

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onMaximizeChange={onMaximizeChange}
            title="Bloc de Notas"
            icon={<FaStickyNote color="#f1c40f" />}
            defaultWidth={500}
            defaultHeight={400}
            className="notepad-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="notepad-container">
                <div className="notepad-toolbar">
                    <div className="file-name-input">
                        <input
                            type="text"
                            value={fileName}
                            onChange={(e) => setFileName(e.target.value)}
                            placeholder="nombre.txt"
                            title="Nombre del archivo"
                        />
                    </div>
                    <div className="notepad-actions">
                        <button onClick={handleSave} disabled={isSaving} title="Guardar en Documentos">
                            <FaSave /> {isSaving ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button onClick={handleClear} className="clear-btn" title="Limpiar contenido">
                            <FaTrash /> Limpiar
                        </button>
                    </div>
                </div>

                {message.text && (
                    <div className={`notepad-message ${message.type}`}>
                        {message.text}
                    </div>
                )}

                <textarea
                    className="notepad-textarea"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Escribe tus notas aquí..."
                    spellCheck="false"
                />

                <div className="notepad-footer">
                    <span>Caracteres: {content.length}</span>
                    <span>Guardado en: Documents/block de notas</span>
                </div>
            </div>
        </Window>
    );
};

export default Notepad;
