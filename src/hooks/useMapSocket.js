import { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';

const useMapSocket = (travelers, planet, isOpen, onUserJoined, onCombatEvent) => {
    const [isConnected, setIsConnected] = useState(false);
    const [remotePlayers, setRemotePlayers] = useState({});
    const socketRef = useRef(null);
    const usernameRef = useRef(localStorage.getItem('chat_username') || 'Piloto Anónimo');
    const userIdRef = useRef('user-' + Math.random().toString(36).substr(2, 9));
    const seenUsersRef = useRef(new Set());

    const onUserJoinedRef = useRef(onUserJoined);
    useEffect(() => {
        onUserJoinedRef.current = onUserJoined;
    }, [onUserJoined]);

    const onCombatEventRef = useRef(onCombatEvent);
    useEffect(() => {
        onCombatEventRef.current = onCombatEvent;
    }, [onCombatEvent]);

    const baseSpeed = 0.000037;

    useEffect(() => {
        if (!isOpen) return;

        console.log('[Socket] Connecting...');
        // In some environments, we might need a specific port if not proxied
        const socketUrl = window.location.hostname === 'localhost' ? 'http://localhost:3002' : '/';
        const newSocket = io(socketUrl);

        socketRef.current = newSocket;

        newSocket.on('connect', () => {
            console.log('[Socket] Connected, joining map room');
            setIsConnected(true);
            newSocket.emit('join_map');
        });

        newSocket.on('disconnect', () => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
            setRemotePlayers({});
            seenUsersRef.current.clear();
        });

        newSocket.on('connect_error', (err) => {
            console.error('[Socket] Connection error:', err);
            setIsConnected(false);
            setRemotePlayers({});
            seenUsersRef.current.clear();
        });

        const handleMapSync = (data) => {
            if (data.userId === userIdRef.current) return;

            if (!seenUsersRef.current.has(data.userId)) {
                console.log(`[Socket] New user joined: ${data.username} (${data.userId})`);
                seenUsersRef.current.add(data.userId);
                if (onUserJoinedRef.current) {
                    onUserJoinedRef.current(data.username || 'Piloto Desconocido', data.userId);
                }
            }

            setRemotePlayers(prev => {
                const existingUser = prev[data.userId];

                // Optimized travelers sync
                const syncedTravelers = (data.travelers || []).map(t => {
                    if (existingUser && existingUser.travelers) {
                        const et = existingUser.travelers.find(x => x.id === t.id);
                        if (et) {
                            t.hp = Math.min(t.hp ?? 125, et.hp ?? 125);
                        }
                    }
                    return t;
                }).filter(t => (t.hp ?? 125) > 1);

                // Planet Sync Guard: prevent stale syncs from reverting a recent reset or damage
                let nextPlanet = data.planet;
                if (existingUser && existingUser.planet && nextPlanet) {
                    const currentPlanet = existingUser.planet;
                    const lastEvent = existingUser.lastPlanetEvent || 0;

                    // If we just processed an event (damage/reset) in the last 2s,
                    // ignore sync if it looks stale (i.e., HP is significantly different 
                    // and doesn't match the new state)
                    if (Date.now() - lastEvent < 2000) {
                        if (currentPlanet.hp > 1 && nextPlanet.hp <= 1) {
                            // Sync says dead, but event said alive - IGNORE sync
                            nextPlanet = currentPlanet;
                        } else if (currentPlanet.hp <= 1 && nextPlanet.hp > 1) {
                            // Sync says alive, but event said dead - IGNORE sync
                            nextPlanet = currentPlanet;
                        }
                    }
                }

                return {
                    ...prev,
                    [data.userId]: {
                        username: data.username,
                        travelers: syncedTravelers,
                        planet: nextPlanet,
                        lastUpdated: Date.now(),
                        lastPlanetEvent: existingUser?.lastPlanetEvent || 0
                    }
                };
            });
        };

        newSocket.on('map_sync', handleMapSync);

        newSocket.on('map_combat_shoot', (data) => {
            if (data.userId === userIdRef.current) return;
            if (onCombatEventRef.current) onCombatEventRef.current('shoot', data);
        });

        newSocket.on('map_combat_hit', (data) => {
            if (data.userId === userIdRef.current) return;
            if (onCombatEventRef.current) onCombatEventRef.current('hit', data);
        });

        // Real-time destroy: remove the plane from ALL clients immediately
        newSocket.on('map_combat_destroy', (data) => {
            console.log('[Socket] Received destroy event:', data);
            setRemotePlayers(prev => {
                const next = { ...prev };
                for (const uId in next) {
                    if (next[uId].travelers) {
                        const filtered = next[uId].travelers.filter(t => t.id !== data.targetId);
                        if (filtered.length !== next[uId].travelers.length) {
                            next[uId] = { ...next[uId], travelers: filtered };
                        }
                    }
                }
                return next;
            });
            if (onCombatEventRef.current) onCombatEventRef.current('destroy', data);
        });

        // --- Planet Defense Events ---
        newSocket.on('planet_damage', (data) => {
            if (data.userId !== userIdRef.current) {
                setRemotePlayers(prev => {
                    const next = { ...prev };
                    if (next[data.userId] && next[data.userId].planet) {
                        const oldHp = next[data.userId].planet.hp || 1000;
                        next[data.userId] = {
                            ...next[data.userId],
                            planet: { ...next[data.userId].planet, hp: Math.min(oldHp, data.newHp) },
                            lastPlanetEvent: Date.now() // Mark timestamp
                        };
                    }
                    return next;
                });
            }
            if (onCombatEventRef.current) onCombatEventRef.current('planet_damage', data);
        });

        newSocket.on('planet_destroyed', (data) => {
            if (data.userId !== userIdRef.current) {
                setRemotePlayers(prev => {
                    const next = { ...prev };
                    if (next[data.userId] && next[data.userId].planet) {
                        next[data.userId] = {
                            ...next[data.userId],
                            planet: { ...next[data.userId].planet, hp: 1 },
                            lastPlanetEvent: Date.now() // Mark timestamp
                        };
                    }
                    return next;
                });
            }
            if (onCombatEventRef.current) onCombatEventRef.current('planet_destroyed', data);
        });

        newSocket.on('planet_reset', (data) => {
            if (data.userId !== userIdRef.current) {
                setRemotePlayers(prev => {
                    const next = { ...prev };
                    // Even if player didn't exist, we create them on reset
                    next[data.userId] = {
                        ...(next[data.userId] || { username: data.username || 'Piloto' }),
                        planet: { pos: data.pos, hp: 1000, maxHp: 1000 },
                        lastPlanetEvent: Date.now(),
                        lastUpdated: Date.now()
                    };
                    return next;
                });
            }
            if (onCombatEventRef.current) onCombatEventRef.current('planet_reset', data);
        });

        return () => {
            if (socketRef.current) {
                console.log('[Socket] Disconnecting...');
                socketRef.current.off('map_sync', handleMapSync);
                socketRef.current.off('map_combat_shoot');
                socketRef.current.off('map_combat_hit');
                socketRef.current.off('map_combat_destroy');
                socketRef.current.off('planet_damage');
                socketRef.current.off('planet_destroyed');
                socketRef.current.off('planet_reset');
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [isOpen]);

    // Update refs synchronously during render to avoid the "stale sync" window 
    // that occurs if we wait for useEffect.
    const planetRef = useRef(planet);
    planetRef.current = planet;

    const travelersRef = useRef(travelers);
    travelersRef.current = travelers;

    // Emit Map Sync periodically on a stable interval
    useEffect(() => {
        if (!isOpen) return;

        console.log('[Socket] Starting sync interval');
        const interval = setInterval(() => {
            if (socketRef.current && socketRef.current.connected && (travelersRef.current.length > 0 || planetRef.current)) {
                socketRef.current.emit('map_sync', {
                    userId: userIdRef.current,
                    username: usernameRef.current,
                    travelers: travelersRef.current,
                    planet: planetRef.current
                });
            }
        }, 60); // 60ms real-time sync for precise hit detection

        return () => {
            console.log('[Socket] Stopping sync interval');
            clearInterval(interval);
        };
    }, [isOpen]);

    // Clean up inactive remote players
    useEffect(() => {
        const intervalId = setInterval(() => {
            setRemotePlayers(prevRemote => {
                const nowTime = Date.now();
                let changed = false;
                const nextRemote = { ...prevRemote };

                for (const rId in nextRemote) {
                    // If no sync received for 5 seconds, assume disconnected
                    if (nowTime - nextRemote[rId].lastUpdated > 5000) {
                        seenUsersRef.current.delete(rId);
                        delete nextRemote[rId];
                        changed = true;
                    }
                }
                return changed ? nextRemote : prevRemote;
            });
        }, 2000); // check every 2 seconds

        return () => clearInterval(intervalId);
    }, []);

    const sendCombatEvent = (type, data) => {
        if (!isOpen || !socketRef.current || !socketRef.current.connected) return;
        console.log(`[Socket] Emitting map_combat_${type}`, data);
        socketRef.current.emit(`map_combat_${type}`, {
            userId: userIdRef.current,
            username: usernameRef.current,
            ...data
        });

        // Optimistic local update so shooter sees immediate feedback on enemy health
        if (type === 'hit') {
            setRemotePlayers(prev => {
                let changed = false;
                const next = { ...prev };
                for (const uId in next) {
                    if (next[uId].travelers) {
                        const newTravelers = next[uId].travelers.map(t => {
                            if (t.id === data.targetId) {
                                changed = true;
                                const maxHp = t.maxHp || 125;
                                const newHp = Math.max(0, (t.hp ?? maxHp) - data.damage);
                                return { ...t, hp: newHp };
                            }
                            return t;
                        }).filter(t => (t.hp ?? 125) > 1);
                        if (changed) {
                            next[uId] = { ...next[uId], travelers: newTravelers };
                            break;
                        }
                    }
                }
                return changed ? next : prev;
            });
        }
    };

    const sendDestroyEvent = (targetId, targetUserId, targetPos) => {
        if (!isOpen || !socketRef.current || !socketRef.current.connected) return;
        console.log('[Socket] Emitting map_combat_destroy for:', targetId);
        socketRef.current.emit('map_combat_destroy', {
            userId: userIdRef.current,
            targetId,
            targetUserId,
            targetPos
        });
        // Also remove from local remotePlayers immediately
        setRemotePlayers(prev => {
            const next = { ...prev };
            if (next[targetUserId] && next[targetUserId].travelers) {
                next[targetUserId] = {
                    ...next[targetUserId],
                    travelers: next[targetUserId].travelers.filter(t => t.id !== targetId)
                };
            }
            return next;
        });
    };

    const sendPlanetDamage = (damage, newHp, targetUserId) => {
        if (!isOpen || !socketRef.current || !socketRef.current.connected) return;
        const targetId = targetUserId || userIdRef.current;
        socketRef.current.emit('planet_damage', { userId: targetId, damage, newHp });
        if (newHp <= 1) {
            socketRef.current.emit('planet_destroyed', { userId: targetId, killerName: usernameRef.current });
        }
    };

    const sendPlanetReset = (newPos) => {
        if (!isOpen || !socketRef.current || !socketRef.current.connected) return;
        socketRef.current.emit('planet_reset', {
            userId: userIdRef.current,
            pos: newPos || planetRef.current?.pos
        });
    };

    return { socket: socketRef.current, isConnected, remotePlayers, sendCombatEvent, sendDestroyEvent, sendPlanetDamage, sendPlanetReset, localUserId: userIdRef.current };
};

export default useMapSocket;
