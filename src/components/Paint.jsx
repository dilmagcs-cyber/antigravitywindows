import React, { useState, useRef, useEffect, forwardRef } from 'react';
import Window from './Window';
import { FaPencilAlt, FaEraser, FaTrash, FaDownload, FaUndo, FaRedo, FaFillDrip } from 'react-icons/fa';
import { useNotifications } from '../contexts/NotificationContext';
import './Paint.css';

const Paint = forwardRef(({ isOpen, onClose, isMinimized, onMinimize, style, onMouseDown, onMaximizeChange }, ref) => {
    const canvasRef = useRef(null);
    const contextRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#ffffff');
    const [brushSize, setBrushSize] = useState(5);
    const [tool, setTool] = useState('brush'); // 'brush' or 'eraser'
    const [history, setHistory] = useState([]);
    const [historyStep, setHistoryStep] = useState(-1);
    const [opacity, setOpacity] = useState(1);
    const { addNotification } = useNotifications();
    const lastPos = useRef({ x: 0, y: 0 });

    const colors = [
        '#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff',
        '#ffff00', '#ff00ff', '#00ffff', '#ffa500', '#8b4513'
    ];

    useEffect(() => {
        if (isOpen && canvasRef.current) {
            const canvas = canvasRef.current;
            // Setup canvas size based on container
            const container = canvas.parentElement;
            canvas.width = container.offsetWidth * 2;
            canvas.height = container.offsetHeight * 2;
            canvas.style.width = `${container.offsetWidth}px`;
            canvas.style.height = `${container.offsetHeight}px`;

            const context = canvas.getContext('2d');
            context.scale(2, 2);
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.strokeStyle = color;
            context.lineWidth = brushSize;
            contextRef.current = context;

            // Transparencia por defecto para permitir exportación sin fondo
            context.clearRect(0, 0, canvas.width, canvas.height);

            saveHistory();
        }
    }, [isOpen]);

    const saveHistory = () => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        const newHistory = history.slice(0, historyStep + 1);
        newHistory.push(canvas.toDataURL());
        setHistory(newHistory);
        setHistoryStep(newHistory.length - 1);
    };

    const undo = () => {
        if (historyStep > 0) {
            const newStep = historyStep - 1;
            setHistoryStep(newStep);
            loadHistoryStep(newStep);
        }
    };

    const redo = () => {
        if (historyStep < history.length - 1) {
            const newStep = historyStep + 1;
            setHistoryStep(newStep);
            loadHistoryStep(newStep);
        }
    };

    const loadHistoryStep = (step) => {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        const img = new Image();
        img.src = history[step];
        img.onload = () => {
            context.save();
            context.globalCompositeOperation = 'source-over';
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(img, 0, 0, canvas.width / 2, canvas.height / 2);
            context.restore();
        };
    };

    const startDrawing = ({ nativeEvent }) => {
        const { offsetX, offsetY } = getCoordinates(nativeEvent);
        lastPos.current = { x: offsetX, y: offsetY };
        setIsDrawing(true);
    };

    const draw = ({ nativeEvent }) => {
        if (!isDrawing) return;
        const { offsetX, offsetY, pressure } = getCoordinates(nativeEvent);

        const context = contextRef.current;
        context.lineWidth = brushSize * pressure;
        context.lineCap = 'round';
        context.lineJoin = 'round';

        context.beginPath();
        context.moveTo(lastPos.current.x, lastPos.current.y);

        if (tool === 'eraser') {
            context.globalCompositeOperation = 'destination-out';
            context.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            context.globalCompositeOperation = 'source-over';
            // Convert hex to RGBA with current opacity
            const r = parseInt(color.slice(1, 3), 16);
            const g = parseInt(color.slice(3, 5), 16);
            const b = parseInt(color.slice(5, 7), 16);
            context.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
        }

        context.lineTo(offsetX, offsetY);
        context.stroke();

        lastPos.current = { x: offsetX, y: offsetY };
    };

    const stopDrawing = () => {
        if (isDrawing) {
            setIsDrawing(false);
            saveHistory();
        }
    };

    const getCoordinates = (event) => {
        const rect = canvasRef.current.getBoundingClientRect();
        let offsetX, offsetY, pressure = 1;

        if (event.touches && event.touches[0]) {
            offsetX = event.touches[0].clientX - rect.left;
            offsetY = event.touches[0].clientY - rect.top;
            pressure = event.touches[0].force || 1;
        } else {
            offsetX = event.offsetX || (event.clientX - rect.left);
            offsetY = event.offsetY || (event.clientY - rect.top);
            // pointerId 1 is usually mouse, pressure 0.5 is common for mouse click
            // For pens, pressure ranges from 0 to 1
            pressure = event.pressure !== undefined && event.pressure !== 0 ? event.pressure : 1;
        }

        return { offsetX, offsetY, pressure };
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        context.clearRect(0, 0, canvas.width, canvas.height);
        saveHistory();
    };

    const downloadImage = () => {
        const link = document.createElement('a');
        link.download = `drawing_${Date.now()}.png`;
        link.href = canvasRef.current.toDataURL('image/png');
        link.click();
    };

    const saveToSystem = async () => {
        if (!canvasRef.current) return;

        try {
            const blob = await new Promise(resolve => canvasRef.current.toBlob(resolve, 'image/png'));
            const formData = new FormData();
            formData.append('file', blob, `dibujo_${Date.now()}.png`);

            const response = await fetch('/api/upload?path=Pictures/dibujos', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                addNotification('create', `dibujo_${Date.now()}.png`, 'Pictures/dibujos');
            } else {
                addNotification('error', 'Error al guardar el dibujo', 'Paint');
            }
        } catch (error) {
            console.error('Error saving to system:', error);
            addNotification('error', 'Error de conexión con el servidor', 'Paint');
        }
    };

    if (!isOpen) return null;

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            title="Antigravity Paint"
            icon={<FaPencilAlt color="#ff6b6b" />}
            defaultWidth={800}
            defaultHeight={600}
            onMouseDown={onMouseDown}
            onMaximizeChange={onMaximizeChange}
            style={style}
            className="paint-window"
        >
            <div className="paint-container">
                <div className="paint-toolbar">
                    <div className="tool-group">
                        <button
                            className={`tool-btn ${tool === 'brush' ? 'active' : ''}`}
                            onClick={() => setTool('brush')}
                            title="Lápiz"
                        >
                            <FaPencilAlt />
                        </button>
                        <button
                            className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
                            onClick={() => setTool('eraser')}
                            title="Borrador"
                        >
                            <FaEraser />
                        </button>
                    </div>

                    <div className="divider" />

                    <div className="brush-controller">
                        <span className="control-label">Tamaño Máx</span>
                        <input
                            type="range"
                            min="1"
                            max="100"
                            value={brushSize}
                            onChange={(e) => setBrushSize(parseInt(e.target.value))}
                            className="size-slider"
                        />
                        <div className="size-preview" style={{
                            width: `${Math.min(brushSize, 20)}px`,
                            height: `${Math.min(brushSize, 20)}px`,
                            backgroundColor: tool === 'eraser' ? '#fff' : color,
                            opacity: tool === 'eraser' ? 1 : opacity
                        }}></div>
                    </div>

                    <div className="divider" />

                    <div className="brush-controller">
                        <span className="control-label">Opacidad</span>
                        <input
                            type="range"
                            min="0.1"
                            max="1"
                            step="0.1"
                            value={opacity}
                            onChange={(e) => setOpacity(parseFloat(e.target.value))}
                            className="size-slider"
                        />
                        <span className="control-label" style={{ width: '30px' }}>{Math.round(opacity * 100)}%</span>
                    </div>

                    <div className="divider" />

                    <div className="color-palette">
                        {colors.map((c) => (
                            <div
                                key={c}
                                className={`color-swatch ${color === c ? 'selected' : ''}`}
                                style={{ backgroundColor: c }}
                                onClick={() => {
                                    setColor(c);
                                    setTool('brush');
                                }}
                            />
                        ))}
                        <input
                            type="color"
                            value={color}
                            onChange={(e) => {
                                setColor(e.target.value);
                                setTool('brush');
                            }}
                            className="custom-color-picker"
                        />
                    </div>

                    <div className="divider" />

                    <div className="tool-group">
                        <button className="tool-btn" onClick={undo} disabled={historyStep <= 0} title="Deshacer">
                            <FaUndo />
                        </button>
                        <button className="tool-btn" onClick={redo} disabled={historyStep >= history.length - 1} title="Rehacer">
                            <FaRedo />
                        </button>
                        <button className="tool-btn" onClick={clearCanvas} title="Limpiar">
                            <FaTrash />
                        </button>
                        <button className="tool-btn" onClick={saveToSystem} title="Guardar en Galería">
                            <FaFillDrip />
                        </button>
                        <button className="tool-btn primary" onClick={downloadImage} title="Exportar PNG">
                            <FaDownload />
                        </button>
                    </div>
                </div>

                <div className="canvas-wrapper">
                    <canvas
                        ref={canvasRef}
                        onPointerDown={startDrawing}
                        onPointerMove={draw}
                        onPointerUp={stopDrawing}
                        onPointerLeave={stopDrawing}
                        style={{ touchAction: 'none' }}
                        className="paint-canvas"
                    />
                </div>
            </div>
        </Window>
    );
});

export default Paint;
