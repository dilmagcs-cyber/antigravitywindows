import React from 'react';
import Window from './Window';
import { FaTrash, FaUndo, FaTrashAlt } from 'react-icons/fa';
import { useRecycleBin } from '../contexts/RecycleBinContext';
import './RecycleBin.css';

const RecycleBin = ({ isOpen, onClose, isMinimized, onMinimize, onMaximizeChange, style, onMouseDown }) => {
    const { binItems, restoreItem, deletePermanently, emptyBin } = useRecycleBin();

    const handleRestore = (id) => {
        restoreItem(id);
        // In a real app we would also call a backend to move the file back
        alert('File restored to its original location (Simulated)');
    };

    const handleDelete = (id) => {
        if (window.confirm('¿Eliminar permanentemente este archivo?')) {
            deletePermanently(id);
        }
    };

    const handleEmptyBin = () => {
        if (window.confirm('¿Estás seguro de que deseas vaciar la Papelera de Reciclaje?')) {
            emptyBin();
        }
    };

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onMaximizeChange={onMaximizeChange}
            title="Papelera de Reciclaje"
            icon={<FaTrash color="#333" />}
            defaultWidth={600}
            defaultHeight={400}
            className="recycle-bin-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="recycle-bin-container">
                <div className="recycle-bin-toolbar">
                    <button onClick={handleEmptyBin} className="empty-btn" disabled={binItems.length === 0}>
                        <FaTrashAlt /> Vaciar Papelera
                    </button>
                    <span className="bin-count">{binItems.length} elementos</span>
                </div>

                <div className="recycle-bin-grid">
                    {binItems.length === 0 ? (
                        <div className="empty-message">La Papelera de Reciclaje está vacía</div>
                    ) : (
                        <table>
                            <thead>
                                <tr>
                                    <th>Nombre</th>
                                    <th>Fecha de eliminación</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {binItems.map(item => (
                                    <tr key={item.id}>
                                        <td>{item.name}</td>
                                        <td>{new Date(item.deletedAt).toLocaleString()}</td>
                                        <td className="actions">
                                            <button onClick={() => handleRestore(item.id)} title="Restaurar">
                                                <FaUndo />
                                            </button>
                                            <button onClick={() => handleDelete(item.id)} title="Eliminar permanentemente" className="delete-btn">
                                                <FaTrashAlt />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </Window>
    );
};

export default RecycleBin;
