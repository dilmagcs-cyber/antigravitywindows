import React, { useState, useEffect, useRef } from 'react';

import io from 'socket.io-client';
import { FaPaperPlane, FaTimes, FaRegCommentDots, FaPhone } from 'react-icons/fa';
import './ChatApp.css';

import Window from './Window';
import CallOverlay from './CallOverlay';

/**
 * G.711 A-law compression utilities
 * Reduces 16-bit PCM to 8-bit while preserving voice quality.
 */
const encodeALaw = (pcm) => {
    let mask = (pcm < 0) ? 0xD5 : 0x55;
    if (pcm < 0) pcm = -pcm;
    let seg = 0;
    pcm = (pcm >> 3) & 0xFFF;
    if (pcm >= 2048) { seg = 7; pcm >>= 7; }
    else if (pcm >= 1024) { seg = 6; pcm >>= 6; }
    else if (pcm >= 512) { seg = 5; pcm >>= 5; }
    else if (pcm >= 256) { seg = 4; pcm >>= 4; }
    else if (pcm >= 128) { seg = 3; pcm >>= 3; }
    else if (pcm >= 64) { seg = 2; pcm >>= 2; }
    else if (pcm >= 32) { seg = 1; pcm >>= 1; }
    else { seg = 0; pcm >>= 0; }
    return ((seg << 4) | (pcm & 0xF)) ^ mask;
};

const decodeALaw = (alaw) => {
    alaw ^= 0x55;
    let sign = (alaw & 0x80) ? -1 : 1;
    let seg = (alaw & 0x70) >> 4;
    let aval = alaw & 0x0F;
    let t = (aval << 4) | 8;
    if (seg > 0) t = (t + 256) << (seg - 1);
    return sign * t;
};

const SOCKET_URL = '/';

const ChatApp = ({
    isOpen, onClose, isMinimized, onMinimize, onStartClick, style,
    onMouseDown, onMaximizeChange, onCallStateChange, setGlobalCallUI
}) => {
    const [socket, setSocket] = useState(null);
    const socketRef = useRef(null);
    const [isRegistered, setIsRegistered] = useState(false);
    const [isConnected, setIsConnected] = useState(true);
    const [username, setUsername] = useState('');
    const [room, setRoom] = useState('General');
    const [userId, setUserId] = useState(null);
    const [message, setMessage] = useState('');
    const [messages, setMessages] = useState([]);
    const messagesEndRef = useRef(null);

    const [isWindowMaximized, setIsWindowMaximized] = useState(false);

    // Mobile chat state
    const [unreadCounts, setUnreadCounts] = useState({});
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
    const isMobileRef = useRef(false);

    // Preferences
    const [isAutoStartEnabled, setIsAutoStartEnabled] = useState(() => {
        return localStorage.getItem('chat_auto_start') === 'true';
    });

    // Call state
    const [callStatus, setCallStatus] = useState(null); // 'ringing', 'incoming', 'active'
    const [callPartner, setCallPartner] = useState(null);
    const [isMuted, setIsMuted] = useState(false);
    const isMutedRef = useRef(false);
    const processorNode = useRef(null);
    const audioContext = useRef(null);
    const audioQueue = useRef([]);
    const isPlaying = useRef(false);
    const callStatusRef = useRef(null);
    const callPartnerRef = useRef(null);
    const nextStartTime = useRef(0);
    const audioStreamRef = useRef(null);

    // Video call state
    const [isVideoEnabled, setIsVideoEnabled] = useState(false);
    const [remoteVideoSrc, setRemoteVideoSrc] = useState(null);
    const [isRemoteVideoAccepted, setIsRemoteVideoAccepted] = useState(false);
    const [isPartnerCameraReady, setIsPartnerCameraReady] = useState(false);
    const [isLocalVideoTransmitting, setIsLocalVideoTransmitting] = useState(false);
    const [partnerVideoRequested, setPartnerVideoRequested] = useState(false);
    const localVideoRef = useRef(null);
    const videoCanvasRef = useRef(document.createElement('canvas'));
    const videoStreamRef = useRef(null);
    const videoIntervalRef = useRef(null);
    const [videoCompression, setVideoCompression] = useState(0.4);
    const videoCompressionRef = useRef(0.4);
    const [videoQuality, setVideoQuality] = useState(0.7);
    const videoQualityRef = useRef(0.7);
    const lastVideoFrameTimeRef = useRef(0);
    const isLocalVideoTransmittingRef = useRef(false);
    const isRemoteVideoAcceptedRef = useRef(false);

    // Use effect to sync CallOverlay with Global UI in App.jsx
    useEffect(() => {
        if (callStatus && setGlobalCallUI) {
            setGlobalCallUI(
                <CallOverlay
                    partnerName={callPartner?.name || callPartner?.fromName}
                    status={callStatus}
                    onAccept={acceptCall}
                    onReject={rejectCall}
                    onHangUp={() => {
                        const partnerId = callPartner?.userId || callPartner?.fromId;
                        if (socket && partnerId) {
                            socket.emit('hang_up', { toUserId: partnerId });
                        }
                        cleanupCall();
                    }}
                    localVideoRef={setLocalVideo}
                    remoteVideoSrc={remoteVideoSrc}
                    isVideoEnabled={isVideoEnabled}
                    onToggleVideo={toggleVideo}
                    compression={videoCompression}
                    onCompressionChange={(val) => {
                        setVideoCompression(val);
                        videoCompressionRef.current = val;
                        if (navigator.vibrate) navigator.vibrate(50);
                    }}
                    videoQuality={videoQuality}
                    onVideoQualityChange={(val) => {
                        setVideoQuality(val);
                        videoQualityRef.current = val;
                        if (navigator.vibrate) navigator.vibrate(20); // Softer vibration for quality
                    }}
                    isRemoteVideoAccepted={isRemoteVideoAccepted}
                    onAcceptRemoteVideo={() => setIsRemoteVideoAccepted(true)}
                    onVideoRetry={handleVideoRetry}
                    isLocalVideoTransmitting={isLocalVideoTransmitting}
                    onStartTransmitting={() => {
                        console.log("[Diagnostic] User starting transmission...");
                        setIsLocalVideoTransmitting(true);
                        isLocalVideoTransmittingRef.current = true;

                        // Notify partner ONLY when user explicitly starts sharing
                        const partnerId = callPartnerRef.current?.userId || callPartnerRef.current?.fromId;
                        if (partnerId && socketRef.current) {
                            socketRef.current.emit('video_ready', { toUserId: partnerId });
                        }
                    }}
                    isPartnerCameraReady={isPartnerCameraReady}
                    partnerVideoRequested={partnerVideoRequested}
                    onInvitePartnerVideo={handleInvitePartnerVideo}
                    isMuted={isMuted}
                    onToggleMute={() => {
                        setIsMuted(prev => {
                            const newVal = !prev;
                            isMutedRef.current = newVal;
                            return newVal;
                        });
                    }}
                />
            );
        } else if (setGlobalCallUI && !callStatus) {
            setGlobalCallUI(null);
        }
    }, [
        callStatus, callPartner, isVideoEnabled, remoteVideoSrc,
        isRemoteVideoAccepted, isPartnerCameraReady,
        isLocalVideoTransmitting, partnerVideoRequested,
        videoCompression, setGlobalCallUI, isMuted, videoQuality, unreadCounts
    ]);

    // Update refs whenever state changes
    useEffect(() => {
        socketRef.current = socket;
    }, [socket]);

    useEffect(() => {
        isRemoteVideoAcceptedRef.current = isRemoteVideoAccepted;
    }, [isRemoteVideoAccepted]);

    useEffect(() => {
        callStatusRef.current = callStatus;
        callPartnerRef.current = callPartner;
    }, [callStatus, callPartner]);

    useEffect(() => {
        videoCompressionRef.current = videoCompression;
    }, [videoCompression]);

    useEffect(() => {
        videoQualityRef.current = videoQuality;
    }, [videoQuality]);

    // Callback Ref to ensure stream is applied every time the video element mounts
    const setLocalVideo = React.useCallback((node) => {
        if (node && videoStreamRef.current) {
            console.log("[Diagnostic] Callback Ref: Syncing stream to mounted element");
            node.srcObject = videoStreamRef.current;
            node.play().catch(e => console.error("Error playing in callback ref:", e));
        }
        localVideoRef.current = node;
    }, []);

    // Sync local video stream to the ref whenever it mounts or when state changes
    useEffect(() => {
        if (isVideoEnabled && videoStreamRef.current && localVideoRef.current) {
            if (localVideoRef.current.srcObject !== videoStreamRef.current) {
                console.log("[Diagnostic] Syncing stream to local video element");
                localVideoRef.current.srcObject = videoStreamRef.current;
                localVideoRef.current.play().catch(e => console.error("Error playing synced video:", e));
            }
        }
    }, [isVideoEnabled, isLocalVideoTransmitting, callStatus, callPartner]);

    useEffect(() => {
        const savedName = localStorage.getItem('chat_username');
        if (savedName) {
            setUsername(savedName);
        }
    }, []);

    // Detect mobile screen size
    useEffect(() => {
        const checkMobile = () => {
            isMobileRef.current = window.innerWidth <= 768;
        };

        checkMobile();
        window.addEventListener('resize', checkMobile);

        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    const [users, setUsers] = useState([]);

    useEffect(() => {
        if (isOpen && !socket) {
            const newSocket = io(SOCKET_URL);
            setSocket(newSocket);

            newSocket.on('connect', () => {
                console.log('Connected to socket server');
                setIsConnected(true);
                // Request current user list after connecting
                newSocket.emit('get_user_list');

                // Auto-register if username is saved
                const savedName = localStorage.getItem('chat_username');
                if (savedName && savedName.trim()) {
                    newSocket.emit('register', savedName.trim(), (response) => {
                        setUserId(response.userId);
                        setIsRegistered(true);
                        setRoom('General');
                        // Join default room after auto-registration
                        newSocket.emit('join_room', 'General', (history) => {
                            setMessages(history || []);
                        });
                    });
                }
            });

            newSocket.on('receive_message', (msg) => {
                setMessages((prev) => [...prev, msg]);

                // Track unread messages for mobile
                if (isMobileRef.current && msg.room !== room) {
                    setUnreadCounts(prev => ({
                        ...prev,
                        [msg.room]: (prev[msg.room] || 0) + 1
                    }));
                }
            });

            newSocket.on('user_list', (userList) => {
                // Filter out self
                setUsers(userList);
            });

            // WebRTC Call Listeners
            newSocket.on('incoming_call', (data) => {
                console.log('Incoming call from:', data.fromName);
                setCallPartner(data);
                callPartnerRef.current = data;
                setCallStatus('incoming');
                if (onCallStateChange) onCallStateChange(true);
            });

            newSocket.on('call_accepted', async (data) => {
                console.log('Call accepted by:', data.fromId);
                setCallStatus('active');
                startRecording();
            });

            newSocket.on('video_ready', () => {
                console.log('[Diagnostic] Partner camera is ready');
                setIsPartnerCameraReady(true);
            });

            newSocket.on('request_partner_video', () => {
                setPartnerVideoRequested(true);
            });

            newSocket.on('call_rejected', () => {
                console.log('Call rejected');
                cleanupCall();
            });

            newSocket.on('audio_data', (data) => {
                // Use Refs to avoid stale closure issues
                const currentPartnerId = callPartnerRef.current?.userId || callPartnerRef.current?.fromId;
                const currentStatus = callStatusRef.current;

                if (currentStatus === 'active' && data.fromId === currentPartnerId) {
                    handleIncomingAudio(data.buffer);
                } else if (Math.random() < 0.01) {
                    // Log occasionally why we might be ignoring data
                    console.log('Ignoring audio data:', { currentStatus, fromId: data.fromId, partnerId: currentPartnerId });
                }
            });

            newSocket.on('video_data', (data) => {
                const currentStatus = callStatusRef.current;
                const accepted = isRemoteVideoAcceptedRef.current;

                // Diagnostic: Log every frame arrival
                if (Math.random() < 0.01) { // Log 1% of frames to avoid spamming but confirm flow
                    console.log(`[Diagnostic] Video frame received from ${data.fromId}. Status: ${currentStatus}, Accepted: ${accepted}, Size: ${data.image?.length}`);
                }

                // If we are in a call context (not null), try to display it
                if (currentStatus) {
                    setRemoteVideoSrc(data.image);
                }
            });

            newSocket.on('call_ended', () => {
                console.log('Call ended by partner');
                cleanupCall();
            });



            newSocket.on('disconnect', () => {
                console.log('Socket disconnected');
                setIsConnected(false);
            });

            newSocket.on('connect_error', (err) => {
                console.log('Socket connection error:', err);
                setIsConnected(false);
            });

            return () => {
                newSocket.disconnect();
                setSocket(null);
            };
        }
    }, [isOpen]); // Only connect when open

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const handleRegister = (e) => {
        e.preventDefault();
        if (username.trim() && socket) {
            const cleanName = username.trim();
            localStorage.setItem('chat_username', cleanName);
            const savedUserId = localStorage.getItem('chat_userid');

            socket.emit('register', { name: cleanName, userId: savedUserId }, (response) => {
                setUserId(response.userId);
                localStorage.setItem('chat_userid', response.userId);
                setIsRegistered(true);
                setRoom('General');

                // Join default room
                socket.emit('join_room', 'General', (history) => {
                    setMessages(history || []);
                });
            });
        }
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (message.trim() && socket && userId) {
            const msgData = {
                senderId: userId,
                senderName: username,
                message: message.trim(),
                room: room
            };
            socket.emit('send_message', msgData);
            setMessage('');
        }
    };

    const AVAILABLE_ROOMS = ['General', 'Work', 'Social', 'Random', 'Games'];

    const handleRoomChange = (newRoom) => {
        if (socket && newRoom !== room) {
            setRoom(newRoom);

            // Clear unread count for this room
            setUnreadCounts(prev => {
                const newCounts = { ...prev };
                delete newCounts[newRoom];
                return newCounts;
            });

            // Auto-close sidebar on mobile after selecting a room
            if (isMobileRef.current) {
                setIsMobileSidebarOpen(false);
            }

            socket.emit('join_room', newRoom, (history) => {
                setMessages(history || []);
            });
        }
    };

    const handleUserClick = (targetUser) => {
        if (targetUser.userId === userId) return; // Don't chat with self

        // Create unique room ID for DM
        const dmRoom = [userId, targetUser.userId].sort().join('_');

        if (socket && dmRoom !== room) {
            setRoom(dmRoom);

            // Clear unread count for this DM room
            setUnreadCounts(prev => {
                const newCounts = { ...prev };
                delete newCounts[dmRoom];
                return newCounts;
            });

            // Auto-close sidebar on mobile after selecting a user
            if (isMobileRef.current) {
                setIsMobileSidebarOpen(false);
            }

            socket.emit('join_room', dmRoom, (history) => {
                setMessages(history || []);
            });
        }
    };

    const handleLogout = () => {
        setIsRegistered(false);
        setMessages([]);
        setUserId(null);
        localStorage.removeItem('chat_username');
        if (socket) {
            socket.emit('leave_room', room);
        }
    };

    // --- Socket Audio Logic (PCM Streaming) ---

    const startRecording = async () => {
        if (processorNode.current) return; // Already recording

        try {
            if (!audioContext.current) {
                audioContext.current = new (window.AudioContext || window.webkitAudioContext)({
                    sampleRate: 8000 // Compressed voice-optimized sample rate
                });
            }

            if (audioContext.current.state === 'suspended') {
                await audioContext.current.resume();
            }

            // Check if user previously denied permanently so we don't spam prompts
            const micPerm = localStorage.getItem('chat_mic_permission');
            if (micPerm === 'denied') {
                console.log("Mic permission was previously denied. Skipping prompt and defaulting to listen-only.");
                throw new Error('PermissionDeniedError'); // Trigger listen-only flow
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1
                }
            });

            audioStreamRef.current = stream;

            // If successful, remember permission was granted
            localStorage.setItem('chat_mic_permission', 'granted');

            const source = audioContext.current.createMediaStreamSource(stream);

            // ScriptProcessor size 1024 (approx 64ms at 16k) for lower latency
            const processor = audioContext.current.createScriptProcessor(1024, 1, 1);
            processorNode.current = processor;

            processor.onaudioprocess = (e) => {
                const partnerId = callPartnerRef.current?.userId || callPartnerRef.current?.fromId;
                const currentStatus = callStatusRef.current;
                const muted = isMutedRef.current;

                if (currentStatus === 'active' && socket && partnerId && !muted) {
                    const inputData = e.inputBuffer.getChannelData(0);

                    // Silence Suppression: Check RMS
                    let sumSq = 0;
                    for (let i = 0; i < inputData.length; i++) sumSq += inputData[i] * inputData[i];
                    const rms = Math.sqrt(sumSq / inputData.length);
                    if (rms < 0.005) return; // Don't send silence

                    // Convert Float32 to 8-bit A-law (75% savings vs original 16k PCM)
                    const alawBuffer = new Uint8Array(inputData.length);
                    for (let i = 0; i < inputData.length; i++) {
                        // Clamp to [-1, 1]
                        let s = Math.max(-1, Math.min(1, inputData[i]));
                        // Scaled Int16 for ALaw conversion
                        let pcm16 = s < 0 ? s * 32768 : s * 32767;
                        alawBuffer[i] = encodeALaw(pcm16);
                    }

                    socket.emit('audio_data', {
                        toUserId: partnerId,
                        buffer: alawBuffer.buffer
                    });
                }
            };

            source.connect(processor);
            processor.connect(audioContext.current.destination);
            console.log("Audio capture started. Context State:", audioContext.current.state);
        } catch (err) {
            console.error('Error starting recording:', err);
            // Don't kill the call if it's just a permission issue. Allow listen-only mode.
            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.message === 'PermissionDeniedError') {
                // If it wasn't the cached denial throwing, they actually just clicked Deny
                if (err.message !== 'PermissionDeniedError') {
                    localStorage.setItem('chat_mic_permission', 'denied');
                    alert('No se pudo acceder al micrófono. La llamada continuará en modo "Solo Escucha".');
                }

                // We still want to be able to hear audio, so ensure AudioContext is ready for playback
                if (!audioContext.current) {
                    audioContext.current = new (window.AudioContext || window.webkitAudioContext)({
                        sampleRate: 8000
                    });
                }
            } else if (err.name === 'NotFoundError') {
                alert('No se encontró ningún micrófono conectado. La llamada continuará en modo "Solo Escucha".');
                if (!audioContext.current) {
                    audioContext.current = new (window.AudioContext || window.webkitAudioContext)({
                        sampleRate: 8000
                    });
                }
            } else {
                alert('Error crítico de audio: ' + err.message);
                cleanupCall();
            }
        }
    };

    const handleIncomingAudio = async (arrayBuffer) => {
        // Build audio context if missing or resume if suspended
        if (!audioContext.current) {
            audioContext.current = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 8000
            });
        }

        if (audioContext.current.state === 'suspended') {
            audioContext.current.resume();
        }

        try {
            // Incoming data is 8-bit A-law
            const alawData = new Uint8Array(arrayBuffer);
            const floatData = new Float32Array(alawData.length);

            // Decode A-law back to Float32
            for (let i = 0; i < alawData.length; i++) {
                floatData[i] = decodeALaw(alawData[i]) / 32768.0;
            }

            // Diagnostic log
            if (Math.random() < 0.05) {
                console.log(`Audio RX: ${alawData.length} bytes (A-law 8kHz)`);
            }

            const audioBuffer = audioContext.current.createBuffer(1, floatData.length, 8000);
            audioBuffer.getChannelData(0).set(floatData);

            playAudioBuffer(audioBuffer);
        } catch (e) {
            console.error('Error handling raw audio data:', e);
        }
    };

    const playAudioBuffer = (buffer) => {
        if (!audioContext.current) return;

        const source = audioContext.current.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.current.destination);

        // Calculate start time to avoid gaps
        const currentTime = audioContext.current.currentTime;
        if (nextStartTime.current < currentTime) {
            nextStartTime.current = currentTime;
        }

        source.start(nextStartTime.current);
        nextStartTime.current += buffer.duration;
    };

    const startCall = async (targetUser) => {
        if (callStatus) return;

        setCallPartner(targetUser);
        callPartnerRef.current = targetUser;
        setCallStatus('ringing');
        if (onCallStateChange) onCallStateChange(true);

        socket.emit('call_user', {
            toUserId: targetUser.userId,
            fromName: username,
            fromId: userId
        });

        // Initialize audio immediately to unlock AudioContext (user gesture)
        // Data won't be sent until status is 'active'
        startRecording();
    };

    const acceptCall = () => {
        setCallStatus('active');
        socket.emit('accept_call', { toUserId: callPartner.fromId });
        startRecording();
    };

    const rejectCall = () => {
        socket.emit('reject_call', { toUserId: callPartner.fromId });
        cleanupCall();
    };

    const cleanupCall = () => {
        setCallStatus(null);
        setCallPartner(null);
        callPartnerRef.current = null;
        nextStartTime.current = 0;

        if (processorNode.current) {
            processorNode.current.disconnect();
            processorNode.current = null;
        }

        if (audioContext.current) {
            // We don't necessarily want to close it entirely to avoid re-init overhead, 
            // but we stop the streaming.
            audioContext.current.suspend();
        }

        // Stop all audio tracks explicitly to release microphone light
        if (audioStreamRef.current) {
            audioStreamRef.current.getTracks().forEach(track => track.stop());
            audioStreamRef.current = null;
        }

        // Stop all tracks (video)
        if (localVideoRef.current && localVideoRef.current.srcObject) {
            localVideoRef.current.srcObject.getTracks().forEach(track => track.stop());
            localVideoRef.current.srcObject = null;
        }
        if (videoStreamRef.current) {
            videoStreamRef.current.getTracks().forEach(track => track.stop());
            videoStreamRef.current = null;
        }
        if (videoIntervalRef.current) {
            clearInterval(videoIntervalRef.current);
            videoIntervalRef.current = null;
        }

        setIsVideoEnabled(false);
        setRemoteVideoSrc(null);
        setIsRemoteVideoAccepted(false);
        setIsLocalVideoTransmitting(false);
        isLocalVideoTransmittingRef.current = false; // Add explicitly shutting this down
        setIsPartnerCameraReady(false);
        setPartnerVideoRequested(false);
        setIsMuted(false);
        isMutedRef.current = false;
        setCallStatus(null);
        setCallPartner(null);
        if (onCallStateChange) onCallStateChange(false);
        isPlaying.current = false; // Assuming isPlaying is for audio, reset it
    };

    const toggleVideo = async () => {
        if (isVideoEnabled) {
            // Stop Video
            if (videoStreamRef.current) {
                videoStreamRef.current.getTracks().forEach(track => track.stop());
                videoStreamRef.current = null;
            }
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = null;
            }
            if (videoIntervalRef.current) {
                clearInterval(videoIntervalRef.current);
                videoIntervalRef.current = null;
            }
            setIsVideoEnabled(false);
        } else {
            // Start Video
            try {
                // Check if video was previously denied
                const videoPerm = localStorage.getItem('chat_video_permission');
                if (videoPerm === 'denied') {
                    alert("El permiso de la cámara fue denegado previamente. Habilítalo en tu navegador para usar el video.");
                    return;
                }

                // Relaxed constraints for mobile compatibility
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: 'user',
                        // Don't force width/height here, let browser decide
                    }
                });

                localStorage.setItem('chat_video_permission', 'granted');

                videoStreamRef.current = stream;

                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                    // Important for mobile to actually play
                    localVideoRef.current.play().catch(e => console.error("Error playing local video:", e));
                }

                setIsVideoEnabled(true);

                // Start transmission loop
                const canvas = videoCanvasRef.current;
                const ctx = canvas.getContext('2d');

                const baseWidth = 320;
                const baseHeight = 240;

                videoIntervalRef.current = setInterval(() => {
                    if (callStatusRef.current === 'active' && socket && localVideoRef.current) {
                        try {
                            const videoEl = localVideoRef.current;
                            // Ensure video is ready and has valid dimensions
                            if (videoEl.readyState >= 2 && !videoEl.paused && videoEl.videoWidth > 0) {
                                const compression = videoCompressionRef.current;
                                const targetWidth = Math.max(32, Math.floor(baseWidth * compression));
                                const targetHeight = Math.max(24, Math.floor(baseHeight * compression));

                                // Only resize canvas if dimensions actually changed (optimization)
                                if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
                                    canvas.width = targetWidth;
                                    canvas.height = targetHeight;
                                }

                                // Map full source frame to target canvas
                                ctx.drawImage(videoEl, 0, 0, videoEl.videoWidth, videoEl.videoHeight, 0, 0, canvas.width, canvas.height);

                                // Compress: Quality (0.1-1.0) controls JPEG quantization
                                const quality = videoQualityRef.current;
                                const imageData = canvas.toDataURL('image/jpeg', quality);

                                const partnerId = callPartnerRef.current?.userId || callPartnerRef.current?.fromId;
                                const activeSocket = socketRef.current;
                                const currentStatus = callStatusRef.current;

                                if (partnerId && isLocalVideoTransmittingRef.current && activeSocket && currentStatus === 'active') {
                                    if (Math.random() < 0.01) {
                                        console.log(`[Diagnostic] Emitting video to ${partnerId}. Size: ${imageData.length}`);
                                    }
                                    activeSocket.emit('video_data', {
                                        toUserId: partnerId,
                                        image: imageData
                                    });
                                    lastVideoFrameTimeRef.current = Date.now();
                                } else if (!isLocalVideoTransmittingRef.current) {
                                    if (Math.random() < 0.05) console.log("[Diagnostic] Skipping emit: Local video NOT sharing.");
                                } else if (currentStatus !== 'active') {
                                    if (Math.random() < 0.05) console.log(`[Diagnostic] Skipping emit: Call status is ${currentStatus} (need 'active').`);
                                }
                            }
                        } catch (e) {
                            console.error("Error capturing video frame:", e);
                        }
                    }
                }, 100); // 10 FPS
            } catch (err) {
                console.error("Error accessing camera:", err);
                if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                    localStorage.setItem('chat_video_permission', 'denied');
                }
                alert(`❌ Error cámara: ${err.name} - ${err.message}`);
            }
        }
    };

    const handleVideoRetry = () => {
        console.log("Reintentando conexión de video...");
        // Close current stream
        if (videoStreamRef.current) {
            videoStreamRef.current.getTracks().forEach(track => track.stop());
            videoStreamRef.current = null;
        }
        if (videoIntervalRef.current) {
            clearInterval(videoIntervalRef.current);
            videoIntervalRef.current = null;
        }
        setIsVideoEnabled(false);
        // Set a small timeout to ensure cleanup before restart
        setTimeout(() => {
            toggleVideo();
        }, 300);
    };

    const handleInvitePartnerVideo = () => {
        const partnerId = callPartnerRef.current?.userId || callPartnerRef.current?.fromId;
        if (partnerId && socket) {
            socket.emit('request_partner_video', { toUserId: partnerId });
        }
    };

    const getRoomDisplayName = (r) => {
        if (AVAILABLE_ROOMS.includes(r)) return r;
        // It's a DM, try to find the other user's name
        // This is tricky because the room ID is just IDs. 
        // Ideally we'd store the partner name in state when clicking.
        // For now, let's just show "Private Chat" or try to parse if we had the map.
        // Simple hack: if it contains '_', it's a DM.
        if (r.includes('_')) return "Private Chat";
        return r;
    };

    // Mobile chat bubbles component
    const renderMobileChatBubbles = () => {
        if (!isMobileRef.current || !isRegistered) return null;

        // Get unique users for DMs
        const onlineUsers = users.filter(u => u.userId !== userId);

        return (
            <>
                {/* Room bubbles */}
                <div className="chat-bubbles-container">
                    {AVAILABLE_ROOMS.map(r => {
                        const unreadCount = unreadCounts[r] || 0;
                        return (
                            <div
                                key={r}
                                className={`chat-bubble room-bubble ${room === r ? 'active' : ''}`}
                                onClick={() => handleRoomChange(r)}
                            >
                                <span className="bubble-name">#{r}</span>
                                {unreadCount > 0 && (
                                    <span className="message-counter">{unreadCount}</span>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* User bubbles */}
                {onlineUsers.length > 0 && (
                    <div className="chat-bubbles-container">
                        {onlineUsers.map(u => {
                            const dmRoom = [userId, u.userId].sort().join('_');
                            const unreadCount = unreadCounts[dmRoom] || 0;
                            return (
                                <div
                                    key={u.userId}
                                    className={`chat-bubble user-bubble ${room.includes(u.userId) ? 'active' : ''}`}
                                    onClick={() => handleUserClick(u)}
                                >
                                    <span className="bubble-status"></span>
                                    <span className="bubble-name">{u.name}</span>
                                    {unreadCount > 0 && (
                                        <span className="message-counter">{unreadCount}</span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </>
        );
    };

    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onStartClick={onStartClick}
            title={isRegistered ? `Chat - ${getRoomDisplayName(room)}` : "Chat"}
            icon={<FaRegCommentDots color="#0078d4" />}
            defaultWidth={640}
            defaultHeight={480}
            minWidth={300}
            minHeight={400}
            resizable={true}
            onMaximizeChange={(val) => {
                setIsWindowMaximized(val);
                if (onMaximizeChange) onMaximizeChange(val);
            }}
            className="chat-window-container"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="chat-app-content">
                {!isRegistered ? (
                    <div className="registration-container">
                        <div className="welcome-card">
                            <div className="welcome-icon">
                                <FaRegCommentDots size={48} />
                            </div>
                            <h2>Welcome to Chat</h2>
                            <p>Connect with others in real-time. Enter your name to start.</p>
                            <form onSubmit={handleRegister} className="registration-form">
                                <div className="input-group">
                                    <input
                                        type="text"
                                        className="registration-input"
                                        placeholder="Enter your name..."
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        autoFocus
                                        required
                                    />
                                </div>
                                <button type="submit" className="register-btn">
                                    Get Started
                                </button>
                            </form>
                        </div>
                    </div >
                ) : (
                    <div className="chat-main-container">
                        <div className={`chat-sidebar ${isMobileSidebarOpen ? 'mobile-open' : ''} ${isWindowMaximized ? 'maximized-mode' : ''}`}>
                            {/* Mobile chat bubbles */}
                            {renderMobileChatBubbles()}

                            {/* Desktop sidebar items */}
                            <div className="sidebar-section">
                                <h3>Rooms</h3>
                                {AVAILABLE_ROOMS.map(r => (
                                    <div
                                        key={r}
                                        className={`sidebar-item ${room === r ? 'active' : ''}`}
                                        onClick={() => handleRoomChange(r)}
                                    >
                                        # {r}
                                    </div>
                                ))}
                            </div>
                            <div className="sidebar-section">
                                <h3>Online Users</h3>
                                {users.filter(u => u.userId !== userId).map(u => (
                                    <div
                                        key={u.userId}
                                        className={`sidebar-item user ${room.includes(u.userId) ? 'active' : ''}`}
                                        onClick={() => handleUserClick(u)}
                                    >
                                        <div className="sidebar-user-actions">
                                            <span className="status-dot"></span>
                                            {u.name}
                                            <button
                                                className="call-icon-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    startCall(u);
                                                }}
                                                title="Llamar"
                                            >
                                                <FaPhone size={12} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {users.filter(u => u.userId !== userId).length === 0 && (
                                    <div className="empty-users">No other users online</div>
                                )}
                            </div>
                            <div className="sidebar-footer">
                                <div className="user-info">
                                    <span className="username-display">{username}</span>
                                </div>
                                <div className="sidebar-settings">
                                    <label className="auto-start-toggle" title="Iniciar chat al arrancar el sistema">
                                        <input
                                            type="checkbox"
                                            checked={isAutoStartEnabled}
                                            onChange={(e) => {
                                                setIsAutoStartEnabled(e.target.checked);
                                                localStorage.setItem('chat_auto_start', e.target.checked);
                                            }}
                                        />
                                        <span className="toggle-label">Auto-inicio</span>
                                    </label>
                                </div>
                                <button className="logout-btn-small" onClick={handleLogout} title="Logout">
                                    Exit
                                </button>
                            </div>
                        </div>

                        <div className="chat-content">
                            {/* Call Overlay removed from here - now in standalone window */}

                            {/* Mobile chat header / Desktop maximized header */}
                            {(isMobileRef.current || isWindowMaximized) && (
                                <div
                                    className="mobile-chat-header"
                                    onClick={() => (isMobileRef.current || isWindowMaximized) && setIsMobileSidebarOpen(!isMobileSidebarOpen)}
                                    style={{ cursor: (isMobileRef.current || isWindowMaximized) ? 'pointer' : 'default' }}
                                >
                                    <button
                                        className="mobile-logout-btn"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleLogout();
                                        }}
                                        title="Logout"
                                    >
                                        Exit
                                    </button>
                                    <h4>{getRoomDisplayName(room)} {isMobileRef.current && <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>▼</span>}</h4>
                                    {room.includes('_') && (
                                        (() => {
                                            // Find the partner in this DM
                                            const partnerId = room.split('_').find(id => id !== userId);
                                            const partnerUser = users.find(u => u.userId === partnerId);
                                            if (partnerUser) {
                                                return (
                                                    <button
                                                        className="mobile-call-btn"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            startCall(partnerUser);
                                                        }}
                                                        title="Llamar"
                                                    >
                                                        <FaPhone />
                                                    </button>
                                                );
                                            }
                                            return null;
                                        })()
                                    )}
                                </div>
                            )}
                            <div className="chat-messages">
                                {messages.map((msg, index) => (
                                    <div
                                        key={index}
                                        className={`message ${msg.senderId === userId ? 'sent' : 'received'}`}
                                    >
                                        <span className="message-sender">{msg.senderName}</span>
                                        {msg.message}
                                    </div>
                                ))}
                                <div ref={messagesEndRef} />
                            </div>
                            <form className="chat-footer" onSubmit={handleSendMessage}>
                                <input
                                    type="text"
                                    className="chat-input"
                                    placeholder={`Message ${getRoomDisplayName(room)}...`}
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                />
                                <button type="submit" className="send-btn">
                                    <FaPaperPlane />
                                </button>
                            </form>
                        </div>
                    </div>

                )}
                {!isConnected && (
                    <div className="connection-status-tag">
                        ⚠️ Sin conexión
                    </div>
                )}
            </div >
        </Window >
    );
};

export default ChatApp;
