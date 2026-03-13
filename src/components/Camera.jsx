import React, { useState, useRef, useEffect } from 'react';
import { FaCamera, FaVideo, FaStop, FaCircle, FaClock, FaShieldAlt, FaExclamationTriangle, FaLock, FaEye, FaCloudUploadAlt, FaTimes } from 'react-icons/fa';
import Window from './Window';
import './Camera.css';
import './CameraSecurity.css';

const Camera = ({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown, onMaximizeChange }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [isWindowMaximized, setIsWindowMaximized] = useState(false);
    const [mode, setMode] = useState('photo'); // 'photo' or 'video'
    const [stream, setStream] = useState(null);
    const [countdown, setCountdown] = useState(null);
    const [timerMode, setTimerMode] = useState('off'); // 'off', '3s', '10s'
    const [permissionStatus, setPermissionStatus] = useState('prompt'); // 'granted', 'denied', 'prompt'
    const [isSecure, setIsSecure] = useState(false);
    const [cameraList, setCameraList] = useState([]);
    const [selectedCamera, setSelectedCamera] = useState('');
    const [error, setError] = useState('');
    const [showPermissionHelp, setShowPermissionHelp] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);

    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const fileInputRef = useRef(null);

    // Check security and permissions on mount
    useEffect(() => {
        checkCameraPermissions();
        checkSecurityContext();
    }, []);

    // Start camera
    useEffect(() => {
        if (isOpen && !isMinimized && permissionStatus === 'granted') {
            startCamera();
        } else {
            stopCamera();
        }
        return () => stopCamera();
    }, [isOpen, isMinimized, permissionStatus, selectedCamera]);

    const checkCameraPermissions = async () => {
        try {
            // Check if mediaDevices is available
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                setError('Tu navegador no soporta acceso a la cámara.');
                setPermissionStatus('denied');
                return;
            }

            // Get available cameras
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(device => device.kind === 'videoinput');
            setCameraList(videoDevices);

            if (videoDevices.length > 0 && !selectedCamera) {
                setSelectedCamera(videoDevices[0].deviceId);
            }

            // Check permission status
            const permission = await navigator.permissions.query({ name: 'camera' });
            setPermissionStatus(permission.state);

            permission.addEventListener('change', () => {
                setPermissionStatus(permission.state);
            });

        } catch (err) {
            console.error('Error checking camera permissions:', err);
            setPermissionStatus('prompt');
        }
    };

    const checkSecurityContext = () => {
        const isHTTPS = location.protocol === 'https:' || location.hostname === 'localhost';
        const isSecureContext = window.isSecureContext;

        setIsSecure(isHTTPS && isSecureContext);

        if (!isSecureContext) {
            setError('⚠️ Contexto inseguro. La cámara requiere HTTPS o localhost.');
            setShowPermissionHelp(true);
        }
    };

    const requestCameraPermission = async () => {
        try {
            const constraints = {
                video: {
                    deviceId: selectedCamera ? { exact: selectedCamera } : undefined,
                    width: { ideal: 1280, max: 1920 },
                    height: { ideal: 720, max: 1080 },
                    facingMode: 'user'
                },
                audio: mode === 'video'
            };

            const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);

            // Permission granted
            setPermissionStatus('granted');
            setError('');

            // Stop the test stream immediately
            mediaStream.getTracks().forEach(track => track.stop());

        } catch (err) {
            console.error('Error requesting camera permission:', err);

            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                setPermissionStatus('denied');
                setError('❌ Permiso de cámara denegado. Por favor, permite el acceso en la configuración del navegador.');
            } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                setError('📷 No se encontró ninguna cámara.');
            } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
                setError('🔒 La cámara está siendo usada por otra aplicación.');
            } else {
                setError(`❌ Error de cámara: ${err.message}`);
            }
            setShowPermissionHelp(true);
        }
    };

    const startCamera = async () => {
        if (permissionStatus !== 'granted') {
            await requestCameraPermission();
            return;
        }

        try {
            const constraints = {
                video: {
                    deviceId: selectedCamera ? { exact: selectedCamera } : undefined,
                    width: { ideal: 1280, max: 1920 },
                    height: { ideal: 720, max: 1080 },
                    facingMode: 'user'
                },
                audio: mode === 'video'
            };

            const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
            setStream(mediaStream);

            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;

                // Add security indicator
                videoRef.current.style.filter = isSecure ? 'none' : 'sepia(0.2)';
            }

            setError('');
        } catch (err) {
            console.error('Error accessing camera:', err);

            let errorMessage = '❌ Error al acceder a la cámara.';
            if (err.name === 'NotAllowedError') {
                errorMessage = '🚫 Permiso denegado. Por favor, permite el acceso a la cámara.';
            } else if (err.name === 'NotReadableError') {
                errorMessage = '🔒 La cámara está siendo usada por otra aplicación.';
            } else if (err.name === 'NotFoundError') {
                errorMessage = '📷 No se encontraron cámaras disponibles.';
            }

            setError(errorMessage);
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const uploadWithProgress = (blob, filename, path) => {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const formData = new FormData();
            formData.append('file', blob, filename);

            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable) {
                    const progress = Math.round((event.loaded / event.total) * 100);
                    setUploadProgress(progress);
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    setUploadProgress(0);
                    resolve(xhr.response);
                } else {
                    setUploadProgress(0);
                    reject(new Error('Upload failed'));
                }
            });

            xhr.addEventListener('error', () => {
                setUploadProgress(0);
                reject(new Error('Network error'));
            });

            xhr.open('POST', `/api/upload?path=${encodeURIComponent(path)}`);
            xhr.send(formData);
        });
    };

    const toggleTimer = () => {
        if (timerMode === 'off') setTimerMode('3s');
        else if (timerMode === '3s') setTimerMode('10s');
        else setTimerMode('off');
    };

    // Take photo
    const takePhoto = async () => {
        if (!videoRef.current || !canvasRef.current) return;

        // Countdown logic
        if (timerMode !== 'off') {
            const seconds = parseInt(timerMode);
            for (let i = seconds; i > 0; i--) {
                setCountdown(i);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
            setCountdown(null);
        }

        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (video.videoWidth === 0 || video.videoHeight === 0) {
            console.error("Video dimensions are 0");
            setError('Error: La cámara no está lista.');
            return;
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);

        // Convert to blob (JPEG format for better performance and smaller size)
        canvas.toBlob(async (blob) => {
            if (!blob) {
                console.error("Canvas toBlob returned null");
                setError('Error al procesar la imagen.');
                return;
            }

            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const filename = `photo_${timestamp}.jpg`;

            // Upload directly to server (Camara folder)
            try {
                await uploadWithProgress(blob, filename, 'Camara');
                // Optional: visual feedback could be added here
            } catch (err) {
                console.error('Save error:', err);
                setError('Error al guardar la foto.');
            }
        }, 'image/jpeg', 0.8);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            // Removed alert
            return;
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `upload_${timestamp}_${file.name}`;
        const formData = new FormData();
        formData.append('file', file, filename);

        // Preview locally
        const previewSrc = URL.createObjectURL(file);
        setPreviewUrl(previewSrc);

        try {
            await uploadWithProgress(file, filename, 'Camara');
            setError('');
        } catch (err) {
            console.error('Upload error:', err);
            setError('Error al subir la imagen');
        }
    };

    const triggerFileUpload = () => {
        if (fileInputRef.current) fileInputRef.current.click();
    };

    const clearPreview = () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
        }
    };

    // Start video recording
    const startRecording = async () => {
        if (!stream || permissionStatus !== 'granted') return;

        try {
            // Restart stream with audio for video mode
            stopCamera();

            const constraints = {
                video: {
                    deviceId: selectedCamera ? { exact: selectedCamera } : undefined,
                    width: { ideal: 1920, max: 1920 },
                    height: { ideal: 1080, max: 1080 },
                    facingMode: 'user'
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            };

            const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
            setStream(mediaStream);

            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }

            const mediaRecorder = new MediaRecorder(mediaStream, {
                mimeType: 'video/webm;codecs=vp9'
            });

            mediaRecorderRef.current = mediaRecorder;
            const chunks = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    chunks.push(event.data);
                }
            };

            mediaRecorder.onstop = async () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const filename = `video_${timestamp}.webm`;

                // Upload directly to server (Camara folder)
                try {
                    await uploadWithProgress(blob, filename, 'Camara');
                } catch (err) {
                    console.error('Save error:', err);
                    alert('❌ Error al guardar el video');
                }
            };

            mediaRecorder.start();
            setIsRecording(true);

        } catch (err) {
            console.error('Error starting video recording:', err);

            let errorMessage = '❌ Error al iniciar la grabación de video.';
            if (err.name === 'NotAllowedError') {
                errorMessage = '🚫 Permiso de micrófono denegado. Por favor, permite el acceso al micrófono.';
            } else if (err.name === 'NotReadableError') {
                errorMessage = '🔒 El micrófono está siendo usado por otra aplicación.';
            } else if (err.name === 'NotFoundError') {
                errorMessage = '🎤 No se encontraron micrófonos disponibles.';
            }

            setError(errorMessage);
        }
    };

    // Stop video recording
    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            title="Camera"
            icon={<FaCamera color="#4CAF50" />}
            defaultWidth={640}
            defaultHeight={480}
            minWidth={300}
            minHeight={400}
            resizable={true}
            onStartClick={onStartClick}
            onMaximizeChange={(val) => {
                setIsWindowMaximized(val);
                if (onMaximizeChange) onMaximizeChange(val);
            }}
            className="camera-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="camera-body">
                {/* Security Header */}
                <div className={`security-header ${isSecure ? 'secure' : 'insecure'}`}>
                    <div className="security-info">
                        {isSecure ? (
                            <>
                                <FaShieldAlt className="security-icon secure" />
                                <span className="security-text">Contexto Seguro</span>
                                <span className="security-badge">HTTPS</span>
                            </>
                        ) : (
                            <>
                                <FaExclamationTriangle className="security-icon insecure" />
                                <span className="security-text">Contexto Inseguro</span>
                                <span className="security-badge warning">HTTP</span>
                            </>
                        )}
                    </div>
                </div>

                {/* Permission Panel */}
                {permissionStatus !== 'granted' && (
                    <div className="permission-panel">
                        <div className="permission-content">
                            <FaLock className="permission-icon" />
                            <div className="permission-text">
                                <h4>Acceso a Cámara Requerido</h4>
                                <p>
                                    {permissionStatus === 'denied'
                                        ? 'El acceso a la cámara fue denegado. Por favor, permite el acceso en la configuración de tu navegador.'
                                        : 'Para usar la cámara, necesitas permitir el acceso en tu navegador.'
                                    }
                                </p>
                                <button
                                    className="permission-request-btn"
                                    onClick={requestCameraPermission}
                                    disabled={permissionStatus === 'denied'}
                                >
                                    {permissionStatus === 'denied' ? 'Abrir Configuración' : 'Permitir Acceso'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    accept="image/*"
                    onChange={handleFileUpload}
                />

                <div className="camera-preview">
                    {previewUrl ? (
                        <div className="preview-container">
                            <img src={previewUrl} alt="Preview" className="captured-preview" />
                            <button className="clear-preview-btn" onClick={clearPreview} title="Volver a cámara">
                                <FaTimes />
                            </button>
                        </div>
                    ) : (
                        <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted={mode === 'photo'}
                            className={isSecure ? 'secure-stream' : 'insecure-stream'}
                        />
                    )}
                    <canvas ref={canvasRef} style={{ display: 'none' }} />

                    {uploadProgress > 0 && (
                        <div className="upload-progress-container">
                            <div className="progress-bar-wrapper">
                                <div
                                    className="progress-bar-fill"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                                <span className="progress-text">Subiendo... {uploadProgress}%</span>
                            </div>
                        </div>
                    )}

                    {/* Camera Selector */}
                    {cameraList.length > 1 && permissionStatus === 'granted' && (
                        <div className="camera-selector">
                            <select
                                value={selectedCamera}
                                onChange={(e) => setSelectedCamera(e.target.value)}
                                className="camera-select"
                            >
                                {cameraList.map((camera, index) => (
                                    <option key={camera.deviceId} value={camera.deviceId}>
                                        📷 Cámara {index + 1} {camera.label || `(${index + 1})`}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {countdown && (
                        <div className="countdown-overlay">
                            <div className="countdown-number">{countdown}</div>
                        </div>
                    )}

                    {isRecording && (
                        <div className="recording-indicator">
                            <FaCircle color="#ff0000" size={12} />
                            <span>REC</span>
                        </div>
                    )}

                    {/* Error Display */}
                    {error && (
                        <div className="camera-error">
                            <FaExclamationTriangle />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Permission Help */}
                    {showPermissionHelp && (
                        <div className="permission-help">
                            <div className="help-content">
                                <h4>🔒 Guía de Permisos de Cámara</h4>
                                <ul>
                                    <li><strong>Chrome:</strong> Click el ícono de 🔒 en la barra de direcciones → Permitir cámara</li>
                                    <li><strong>Firefox:</strong> Click el ícono de cámara en la barra de direcciones → Usar cámara</li>
                                    <li><strong>Safari:</strong> Preferencias → Sitios Web → Cámara → Permitir este sitio</li>
                                    <li><strong>Edge:</strong> Similar a Chrome, permite el acceso al micrófono y cámara</li>
                                </ul>
                                <button onClick={() => setShowPermissionHelp(false)}>Cerrar</button>
                            </div>
                        </div>
                    )}
                    {/* Camera Controls Overlay */}
                    <div className="camera-controls-overlay">
                        <div className="mode-selector">
                            <div
                                className={`mode-toggle-track ${mode}`}
                                onClick={() => setMode(mode === 'photo' ? 'video' : 'photo')}
                                title={mode === 'photo' ? "Cambiar a Video" : "Cambiar a Foto"}
                            >
                                <div className={`mode-icon camera ${mode === 'photo' ? 'active' : ''}`}>
                                    <FaCamera />
                                </div>
                                <div className={`mode-icon video ${mode === 'video' ? 'active' : ''}`}>
                                    <FaVideo />
                                </div>
                                <div className={`mode-toggle-thumb ${mode}`} />
                            </div>
                        </div>

                        <div className="capture-controls">
                            {mode === 'photo' && (
                                <button
                                    className={`timer-btn ${timerMode !== 'off' ? 'active' : ''}`}
                                    onClick={toggleTimer}
                                    title="Timer"
                                >
                                    <FaClock />
                                    {timerMode !== 'off' && <span className="timer-badge">{timerMode}</span>}
                                </button>
                            )}

                            {mode === 'photo' ? (
                                <button className="capture-btn" onClick={takePhoto} disabled={isRecording}>
                                    <FaCamera size={24} />
                                </button>
                            ) : (
                                <>
                                    {!isRecording ? (
                                        <button className="capture-btn record" onClick={startRecording}>
                                            <FaCircle size={24} />
                                        </button>
                                    ) : (
                                        <button className="capture-btn stop" onClick={stopRecording}>
                                            <FaStop size={24} />
                                        </button>
                                    )}
                                </>
                            )}

                            <button
                                className="upload-btn-main"
                                onClick={triggerFileUpload}
                                title="Subir Imagen"
                                disabled={isRecording}
                            >
                                <FaCloudUploadAlt />
                            </button>
                        </div>
                    </div>
                </div>


            </div>
        </Window>
    );
};

export default Camera;
