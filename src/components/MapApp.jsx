import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, Polyline, Circle, Rectangle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { FaMapMarkedAlt, FaLocationArrow, FaPlane } from 'react-icons/fa';
import Window from './Window';
import './MapApp.css';
import useMapSocket from '../hooks/useMapSocket';



// Fix Leaflet's default icon path issues with webpack/vite
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
});

const TOWER_MODES = [
    { emoji: '🗼', name: 'Magneto', color: '#fdd835', desc: 'Atrae oro cercano (200m)', glow: '', cost: 75 },
    { emoji: '⚡', name: 'Energía', color: '#00bcd4', desc: 'Velocidad x2 por 30s', glow: '#00bcd4', cost: 150 },
    { emoji: '💰', name: 'Minero', color: '#4CAF50', desc: '+15 oro cada 8s', glow: '#4CAF50', cost: 100 },
    { emoji: '🔮', name: 'Hechicero', color: '#9c27b0', desc: 'Genera monedas cercanas cada 20s', glow: '#9c27b0', cost: 200 },
    { emoji: '🚀', name: 'Turbo', color: '#ff5722', desc: 'Velocidad x3 por 20s (radio corto ~60m)', glow: '#ff5722', cost: 250 },
    { emoji: '🛡️', name: 'Fortaleza', color: '#3f51b5', desc: 'Radio magnético gigante (500m)', glow: '#3f51b5', cost: 500 },
    { emoji: '🏹', name: 'Artillería', color: '#f44336', desc: 'Ataca naves enemigas (250m)', glow: '#f44336', cost: 150 },
    { emoji: '🎯', name: 'Sniper', color: '#ffeb3b', desc: 'Gran daño, largo alcance (600m)', glow: '#ffeb3b', cost: 300 },
    { emoji: '🩹', name: 'Médico', color: '#e91e63', desc: 'Repara naves aliadas (200m)', glow: '#e91e63', cost: 200 },
    { emoji: '🛡️', name: 'Escudo', color: '#607d8b', desc: 'Refuerza HP del planeta (+500)', glow: '#607d8b', cost: 1000 },
];

// Static Icons defined outside to avoid recreation on render
const userIcon = L.divIcon({
    className: 'user-world-marker',
    html: `<div class="world-icon-wrapper">🌍</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
});

const crosshairIcon = L.divIcon({
    className: 'waypoint-crosshair-icon',
    html: `<div class="crosshair-wrapper"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
});

const goldIcon = L.divIcon({
    className: 'waypoint-gold-icon',
    html: `<div style="font-size: 20px; line-height: 20px; text-align: center; text-shadow: 0 2px 4px rgba(0,0,0,0.3);">💰</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
});

const diamondIcon = L.divIcon({
    html: '<div style="font-size: 24px; filter: drop-shadow(0 0 5px rgba(0,191,255,0.8));">💎</div>',
    className: 'diamond-icon',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

const blackHoleIcon = L.divIcon({
    html: '<div style="font-size: 28px; filter: drop-shadow(0 0 8px #9c27b0);">🕳️</div>',
    className: 'black-hole-icon',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

const pendingPortalIcon = L.divIcon({
    html: '<div style="font-size: 28px; opacity: 0.6;">🕳️</div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

const bankIcon = L.divIcon({
    html: `<div style="font-size: 24px; filter: drop-shadow(0 0 4px #4CAF50);">🏦</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

const travelerIconCache = {};
const getTravelerIcon = (type, isSelected, id, hp = 10, maxHp = 10, inShopRange = false) => {
    const key = `${id}-${type}-${isSelected}-${hp}-${inShopRange}`;
    if (!travelerIconCache[key]) {
        const hpPercentage = Math.max(0, Math.min(100, (hp / maxHp) * 100));
        const barColor = hpPercentage > 50 ? '#4CAF50' : (hpPercentage > 25 ? '#ff9800' : '#f44336');

        travelerIconCache[key] = L.divIcon({
            className: `traveler-airplane-marker ${isSelected ? 'selected' : ''}`,
            html: `
                <div class="traveler-icon-wrapper traveler-rot-${id}" style="${isSelected ? 'border-color: #fdd835;' : ''}">${type === 'avioneta' ? '🛩️' : (type === 'jet' ? '🚀' : '✈️')}</div>
                ${hp > 1 && maxHp > 0 ? `
                <div style="position: absolute; bottom: -8px; left: 50%; transform: translateX(-50%); width: 30px; height: 4px; background: rgba(0,0,0,0.5); border-radius: 2px; overflow: hidden; pointer-events: none;">
                    <div style="width: ${hpPercentage}%; height: 100%; background: ${barColor}; transition: width 0.3s, background-color 0.3s;"></div>
                </div>
                <div style="position: absolute; bottom: -22px; left: 50%; transform: translateX(-50%); font-size: 10px; font-weight: bold; color: ${barColor}; text-shadow: 0 1px 2px rgba(0,0,0,0.8); pointer-events: none;">
                    ${Math.floor(hp)}/${maxHp}
                </div>
                ` : ''}
                ${inShopRange ? `<div style="position: absolute; top: -35px; left: 50%; transform: translateX(-50%); font-size: 20px; animation: bounce 1s infinite;">🏪</div>` : ''}
            `,
            iconSize: [44, 44],
            iconAnchor: [22, 22]
        });
    }
    return travelerIconCache[key];
};

const StoreMenuOverlay = React.memo(({ activeStoreMenu, currentSpeedCost, goldScore, setGoldScore, addNotification, setUpgrades, setTravelers, onClose, upgrades }) => {
    if (!activeStoreMenu) return null;

    const pUp = upgrades.find(u => u.storeId === activeStoreMenu.storeId && u.status === 'pending');
    const progress = pUp ? Math.min(100, ((Date.now() - pUp.startTime) / pUp.duration) * 100) : 0;

    return (
        <div className="store-menu-overlay">
            <div className="store-menu-content">
                <div className="store-menu-header">
                    <h3>Tienda de Mejoras 🏪</h3>
                    <button className="close-btn" onClick={onClose}>✕</button>
                </div>
                <div className="store-menu-body">
                    <p>Mejora tus naves y recarga combustible aquí.</p>

                    <div className="store-item">
                        <div className="item-info">
                            <span className="item-icon">⚡</span>
                            <div className="item-details">
                                <span className="item-name">Mejorar Velocidad</span>
                                <span className="item-cost">Costo: 💰 {currentSpeedCost}</span>
                            </div>
                        </div>
                        <button
                            className={`buy-btn ${pUp ? 'disabled' : ''}`}
                            disabled={!!pUp}
                            onClick={() => {
                                if (pUp) return;
                                if (goldScore < currentSpeedCost) {
                                    alert(`No tienes suficiente oro (Costo: 💰 ${currentSpeedCost})`);
                                    return;
                                }
                                setGoldScore(prev => prev - currentSpeedCost);
                                addNotification(`- 💰 ${currentSpeedCost} (Mejora Velocidad)`);
                                setUpgrades(prev => [...prev, {
                                    id: Date.now(),
                                    type: 'speed',
                                    startTime: Date.now(),
                                    duration: 30000,
                                    status: 'pending',
                                    storeId: activeStoreMenu.storeId
                                }]);
                            }}
                        >
                            {pUp ? 'Mejorando...' : 'Comprar'}
                        </button>
                    </div>

                    <div className="store-item">
                        <div className="item-info">
                            <span className="item-icon">⛽</span>
                            <div className="item-details">
                                <span className="item-name">Recargar Gasolina</span>
                                <span className="item-cost">Costo: 💰 50</span>
                            </div>
                        </div>
                        <button
                            className="buy-btn secondary"
                            onClick={() => {
                                if (goldScore < 50) {
                                    alert('No tienes suficiente oro (Costo: 💰 50)');
                                    return;
                                }
                                setGoldScore(prev => prev - 50);
                                setTravelers(prev => prev.map(t => ({
                                    ...t,
                                    fuel: t.maxFuel || 10000
                                })));
                                addNotification('⛽ ¡Gasolina recargada! Todas las naves al máximo.');
                            }}
                        >
                            Recargar
                        </button>
                    </div>

                    {pUp && (
                        <div className="upgrade-progress-container">
                            <div className="progress-label">Mejora en curso: {Math.floor(progress)}%</div>
                            <div className="progress-bar-bg">
                                <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});

const TowerMenuOverlay = React.memo(({ activeTowerMenu, goldScore, onSelectTowerMode, onRepairTower, onClose }) => {
    if (!activeTowerMenu) return null;

    const currentMode = activeTowerMenu.mode || 0;

    return (
        <div className="tower-menu-overlay">
            <div className="tower-menu-content">
                <div className="tower-menu-header">
                    <h3>Configuración de Torre 🗼</h3>
                    <button className="close-btn" onClick={onClose}>✕</button>
                </div>
                <div className="tower-menu-body">
                    {activeTowerMenu.isBroken ? (
                        <div className="tower-repair-section">
                            <div className="repair-info">
                                <span className="repair-icon">💥</span>
                                <div>
                                    <div className="repair-title">¡Torre Averiada!</div>
                                    <p>El Hechicero necesita mantenimiento urgente.</p>
                                </div>
                            </div>
                            <button className="repair-btn" onClick={() => onRepairTower(activeTowerMenu.id)}>
                                🔧 Reparar (23s)
                            </button>
                        </div>
                    ) : (
                        <div className="tower-modes-grid">
                            {TOWER_MODES.map((mode, idx) => {
                                const isSelected = currentMode === idx;
                                const canAfford = goldScore >= (mode.cost || 0);
                                return (
                                    <div
                                        key={idx}
                                        className={`tower-mode-card ${isSelected ? 'selected' : ''} ${!canAfford && !isSelected ? 'locked' : ''}`}
                                        onClick={() => onSelectTowerMode(activeTowerMenu.id, idx)}
                                    >
                                        <div className="mode-emoji" style={{ filter: mode.glow ? `drop-shadow(0 0 5px ${mode.glow})` : 'none' }}>{mode.emoji}</div>
                                        <div className="mode-name">{mode.name}</div>
                                        {!isSelected && <div className="mode-cost">💰 {mode.cost}</div>}
                                        {isSelected && <div className="mode-status">ACTIVO</div>}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});
const StoreMarker = React.memo(({ s, travelers, upgrades, currentSpeedCost, goldScore, setGoldScore, addNotification, setUpgrades, setTravelers, isActive, isPending, onPosClick, setActiveStoreMenu, setPendingStoreMenu }) => {
    const markerRef = useRef(null);

    useEffect(() => {
        if (isActive && markerRef.current) {
            markerRef.current.openPopup();
        } else if (!isActive && markerRef.current) {
            markerRef.current.closePopup();
        }
    }, [isActive, s.id]);

    const pUp = upgrades.find(u => u.storeId === s.id && u.status === 'pending');
    const progress = pUp ? Math.min(100, ((Date.now() - pUp.startTime) / pUp.duration) * 100) : 0;

    const handleStoreClick = (e) => {
        if (e && e.originalEvent) {
            L.DomEvent.stopPropagation(e.originalEvent);
        }

        // Find if any local traveler is within 10m (~0.00009 units)
        const travelerInRange = travelers.find(t => {
            if (!t.pos) return false;
            const dist = Math.sqrt(Math.pow(s.pos[0] - t.pos[0], 2) + Math.pow(s.pos[1] - t.pos[1], 2));
            return dist < 0.00027;
        });

        if (travelerInRange) {
            // Immediately open the menu instead of pending if clicked directly
            setActiveStoreMenu({ travelerId: travelerInRange.id, storeId: s.id, storePos: s.pos });
        } else {
            addNotification("🚫 Demasiado lejos de la tienda (Rango: 30m)");
        }
    };

    return (
        <React.Fragment>
            <Circle
                center={s.pos}
                radius={30}
                pathOptions={{
                    color: isPending ? '#ff9800' : '#2196F3',
                    fillColor: isPending ? '#ff9800' : '#2196F3',
                    fillOpacity: isPending ? 0.3 : 0.15,
                    weight: isPending ? 2 : 1,
                    dashArray: isPending ? '0' : '3, 5'
                }}
            />
            <Marker
                ref={markerRef}
                position={s.pos}
                icon={L.divIcon({
                    className: 'waypoint-store-icon',
                    html: `<div style="position: relative; cursor: pointer; ${isPending ? 'filter: drop-shadow(0 0 5px #ff9800); transform: scale(1.2); transition: all 0.2s;' : ''}"><div style="font-size: 20px;">🏪</div>${pUp ? `<div style="position: absolute; top: -15px; left: 50%; transform: translateX(-50%); width: 30px; height: 4px; background: #eee; border-radius: 2px; overflow: hidden;"><div style="width: ${progress}%; height: 100%; background: #ff9800;"></div></div>` : ''}</div>`,
                    iconSize: [24, 24],
                    popupAnchor: [0, -12],
                    iconAnchor: [12, 12]
                })}
                eventHandlers={{ click: handleStoreClick }}
            >
                <Popup closeButton={false} className="store-popup">
                    <div style={{ textAlign: 'center', minWidth: '200px', padding: '5px' }}>
                        <h3 style={{ margin: '0 0 5px 0', color: '#333', fontSize: '16px' }}>Tienda 🏪</h3>
                        <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: '#666' }}>Toca para ver mejoras</p>
                    </div>
                </Popup>
            </Marker>
        </React.Fragment>
    );
});

const MapMarkersLayer = React.memo(({
    travelers, remotePlayers, stores, goldItems, targets, towers, passiveGenerators,
    diamond, blackHoles, pendingPortal, selectedTravelerIds, userLocation, position, upgrades,
    onTravelerClick, onPosClick, onTowerClick,
    goldScore, setGoldScore, setUpgrades, addNotification, onSelectTowerMode, onRepairTower,
    activeStoreMenu, setActiveStoreMenu, pendingStoreMenu, setPendingStoreMenu, activeLasers, explosions, localUserId, planet, setTravelers
}) => (
    <>
        {activeLasers && activeLasers.map(l => {
            // Static coords laser (planet shots) skip the ID-tracking logic
            if (l.isStatic) {
                if (!l.startPos || !l.endPos) return null;
                return <Polyline key={l.id} positions={[l.startPos, l.endPos]} color="#00ff00" weight={3} opacity={0.8} />;
            }

            let startPos = null;
            let endPos = null;

            if (l.shooterUserId === localUserId) {
                const s = travelers.find(t => t.id === l.shooterTravelerId);
                if (s) startPos = s.pos;
            } else {
                const rs = remotePlayers[l.shooterUserId];
                if (rs && rs.travelers) {
                    const s = rs.travelers.find(t => t.id === l.shooterTravelerId);
                    if (s) startPos = s.pos;
                }
            }

            if (l.targetUserId === localUserId) {
                const t = travelers.find(t => t.id === l.targetTravelerId);
                if (t) endPos = t.pos;
            } else {
                const rt = remotePlayers[l.targetUserId];
                if (rt && rt.travelers) {
                    const t = rt.travelers.find(x => x.id === l.targetTravelerId);
                    if (t) endPos = t.pos;
                }
            }

            if (!startPos || !endPos) return null;
            return <Polyline key={l.id} positions={[startPos, endPos]} color="#00ff00" weight={3} opacity={0.8} />;
        })}
        {explosions && explosions.map(e => (
            <Marker key={e.id} position={e.pos} interactive={false} icon={L.divIcon({ html: `<div style="font-size: 40px; animation: bounce 0.5s;">💥</div>`, className: 'explosion-icon', iconSize: [40, 40], iconAnchor: [20, 20] })} zIndexOffset={1000} />
        ))}

        {userLocation && planet && planet.hp > 1 && (() => {
            const pct = Math.max(0, Math.min(100, (planet.hp / planet.maxHp) * 100));
            const barColor = pct > 50 ? '#4CAF50' : pct > 25 ? '#ff9800' : '#f44336';
            const pgIcon = L.divIcon({
                html: `<div style="position:relative;text-align:center;cursor:pointer;">
                    <div style="font-size:48px;filter:drop-shadow(0 0 14px ${barColor});animation:pulse 2s infinite;">🌍</div>
                    <div style="position:absolute;top:52px;left:50%;transform:translateX(-50%);width:60px;height:6px;background:rgba(0,0,0,0.5);border-radius:3px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:${barColor};transition:width 0.3s;"></div>
                    </div>
                    <div style="position:absolute;top:62px;left:50%;transform:translateX(-50%);font-size:10px;font-weight:bold;color:${barColor};text-shadow:0 1px 3px rgba(0,0,0,0.9);white-space:nowrap;">
                        ${Math.floor(planet.hp)}/${planet.maxHp} HP
                    </div>
                    <div style="position:absolute;top:78px;left:50%;transform:translateX(-50%);font-size:9px;color:#aef;white-space:nowrap;font-style:italic;">Tu base</div>
                </div>`,
                className: 'planet-gps-icon',
                iconSize: [60, 100],
                iconAnchor: [30, 30]
            });
            return (
                <Marker key="planet-gps" position={userLocation} icon={pgIcon}
                    eventHandlers={{ click: () => onPosClick(userLocation, 'homeMenu') }}
                >
                    <Popup className="world-menu-popup">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '160px' }}>
                            <h4 style={{ margin: '0 0 5px 0', borderBottom: '1px solid #ccc', paddingBottom: '5px' }}>🌍 Planeta Base</h4>
                            <div style={{ fontSize: '13px', color: '#555' }}>HP: <strong style={{ color: barColor }}>{Math.floor(planet.hp)}/{planet.maxHp}</strong></div>
                            <button onClick={() => onPosClick(null, 'generateStore')} style={{ padding: '5px', cursor: 'pointer', background: '#f0f0f0', border: '1px solid #ddd', borderRadius: '4px' }}>[G] Generar Tienda</button>
                        </div>
                    </Popup>
                </Marker>
            );
        })()}
        {diamond && <Marker position={diamond.pos} icon={diamondIcon} />}
        {blackHoles.map(bh => (
            <React.Fragment key={bh.id}>
                <Marker position={bh.p1} icon={blackHoleIcon} eventHandlers={{ click: () => onPosClick(bh.p1) }} />
                <Marker position={bh.p2} icon={blackHoleIcon} eventHandlers={{ click: () => onPosClick(bh.p2) }} />
                <Polyline positions={[bh.p1, bh.p2]} color="#9c27b0" weight={2} dashArray="10, 10" opacity={0.4} />
            </React.Fragment>
        ))}
        {pendingPortal && <Marker position={pendingPortal} icon={pendingPortalIcon} />}
        <style>
            {travelers.map(t => `.traveler-rot-${t.id} { transform: rotate(${(t.rotation || 0) - 45}deg); }`).join('\n')}
        </style>
        {travelers.map(t => (
            <React.Fragment key={t.id}>
                <Marker position={t.pos} icon={getTravelerIcon(t.type, selectedTravelerIds.includes(t.id), t.id, t.hp ?? 10, t.maxHp ?? 10, t.inShopRange)} eventHandlers={{
                    click: (e) => {
                        if (e.originalEvent) e.originalEvent.stopPropagation();
                        L.DomEvent.preventDefault(e.originalEvent);
                        onTravelerClick(t.id);
                    }
                }} />
                {selectedTravelerIds.includes(t.id) && t.pos && (
                    <>
                        {/* PvP Attack Range (0.002 units ≈ 222m) */}
                        <Circle
                            center={t.pos}
                            radius={222}
                            pathOptions={{ color: '#ff4444', fillOpacity: 0.05, weight: 1, dashArray: '5, 10' }}
                            interactive={false}
                        />
                        {/* Planet Attack Range (0.0045 units ≈ 500m) */}
                        <Circle
                            center={t.pos}
                            radius={500}
                            pathOptions={{ color: '#ff9800', fillOpacity: 0.02, weight: 1, dashArray: '10, 15' }}
                            interactive={false}
                        />
                    </>
                )}
                {(t.targetPos || t.waypoints.length > 0) && (
                    <>
                        <Polyline positions={[t.pos, ...(t.targetPos ? [t.targetPos] : []), ...t.waypoints]} color={selectedTravelerIds.includes(t.id) ? "#0078d4" : "#ff9800"} weight={3} dashArray="5, 10" opacity={0.6} />
                        {t.targetPos && <Marker position={t.targetPos} icon={crosshairIcon} interactive={false} />}
                        {t.waypoints.map((wp, idx) => <Marker key={idx} position={wp} icon={crosshairIcon} interactive={false} />)}
                    </>
                )}
            </React.Fragment>
        ))}
        {Object.entries(remotePlayers).map(([uId, p]) => (
            <React.Fragment key={uId}>
                {p.travelers && p.travelers.map(t => {
                    const hp = t.hp ?? 125;
                    const maxHp = t.maxHp ?? 125;
                    const hpPercentage = Math.max(0, Math.min(100, (hp / maxHp) * 100));
                    const barColor = hpPercentage > 50 ? '#4CAF50' : (hpPercentage > 25 ? '#ff9800' : '#f44336');
                    return (
                        <Marker key={`remote-${uId}-${t.id}`} position={t.pos} interactive={false} icon={L.divIcon({
                            html: `<div style="position: relative; text-align: center;">
                                 <div style="font-size: ${t.type === 'jet' ? '28px' : '24px'}; transform: rotate(${(t.rotation || 0) - 45}deg); filter: drop-shadow(0 2px 4px rgba(0,0,0,0.4)) invert(1) hue-rotate(180deg); opacity: 0.85; transition: transform 0.15s linear;">${t.type === 'jet' ? '🚀' : (t.type === 'avion' ? '✈️' : '🛩️')}</div>
                                 <div style="position: absolute; top: 100%; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.6); color: white; padding: 2px 6px; border-radius: 4px; font-size: 10px; white-space: nowrap; margin-top: 4px;">${p.username || 'Piloto'}</div>
                                 <div style="position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); width: 30px; height: 4px; background: rgba(0,0,0,0.5); border-radius: 2px; overflow: hidden; pointer-events: none;">
                                     <div style="width: ${hpPercentage}%; height: 100%; background: ${barColor}; transition: width 0.3s, background-color 0.3s;"></div>
                                 </div>
                                 <div style="position: absolute; bottom: -34px; left: 50%; transform: translateX(-50%); font-size: 10px; font-weight: bold; color: ${barColor}; text-shadow: 0 1px 2px rgba(0,0,0,0.8); pointer-events: none;">
                                     ${Math.floor(hp)}/${maxHp}
                                 </div>
                               </div>`,
                            className: 'remote-traveler-icon', iconSize: [40, 40], iconAnchor: [20, 20]
                        })} zIndexOffset={100} />
                    )
                })}
                {p.planet && p.planet.pos && (p.planet.hp > 1) && (() => {
                    const rp = p.planet;
                    const pct = Math.max(0, Math.min(100, (rp.hp / rp.maxHp) * 100));
                    const barColor = pct > 50 ? '#4CAF50' : pct > 25 ? '#ff9800' : '#f44336';
                    return (
                        <Marker key={`remote-planet-${uId}`} position={rp.pos} interactive={false} icon={L.divIcon({
                            html: `<div style="position:relative;text-align:center;opacity:0.9;">
                                <div style="font-size:40px;filter:drop-shadow(0 0 10px ${barColor});">🌍</div>
                                <div style="position:absolute;top:44px;left:50%;transform:translateX(-50%);width:50px;height:5px;background:rgba(0,0,0,0.5);border-radius:2.5px;overflow:hidden;">
                                    <div style="width:${pct}%;height:100%;background:${barColor};transition:width 0.3s;"></div>
                                </div>
                                <div style="position:absolute;top:52px;left:50%;transform:translateX(-50%);font-size:9px;font-weight:bold;color:${barColor};text-shadow:0 1px 2px rgba(0,0,0,0.8);white-space:nowrap;">
                                    ${Math.floor(rp.hp)}/${rp.maxHp} HP
                                </div>
                                <div style="position:absolute;top:66px;left:50%;transform:translateX(-50%);font-size:9px;color:#eee;white-space:nowrap;background:rgba(0,0,0,0.4);padding:1px 4px;border-radius:3px;">Base de ${p.username || 'Piloto'}</div>
                            </div>`,
                            className: 'remote-planet-icon',
                            iconSize: [60, 80],
                            iconAnchor: [30, 20]
                        })} zIndexOffset={50} />
                    );
                })()}
            </React.Fragment>
        ))}
        {stores.map(s => {
            const currentSpeedCost = 50 + (upgrades.filter(u => u.type === 'speed').length * 20);
            const isActive = activeStoreMenu && activeStoreMenu.storeId === s.id;
            return (
                <StoreMarker
                    key={s.id}
                    s={s}
                    travelers={travelers}
                    upgrades={upgrades}
                    currentSpeedCost={currentSpeedCost}
                    goldScore={goldScore}
                    setGoldScore={setGoldScore}
                    addNotification={addNotification}
                    setUpgrades={setUpgrades}
                    setTravelers={setTravelers}
                    isActive={isActive}
                    isPending={pendingStoreMenu?.storeId === s.id}
                    onPosClick={onPosClick}
                    setActiveStoreMenu={setActiveStoreMenu}
                    setPendingStoreMenu={setPendingStoreMenu}
                />
            );
        })}
        {targets.map(tar => (
            <Marker key={tar.id} position={tar.pos} icon={L.divIcon({ html: `<div style="position: relative;"><div style="font-size: 24px;">🎯 ${tar.lastHit && (Date.now() - tar.lastHit < 600) ? '<span style="position: absolute; top: -15px; left: 50%; transform: translateX(-50%); font-size: 24px; animation: bounce 0.5s">💥</span>' : ''}</div></div>`, iconSize: [30, 30], iconAnchor: [15, 15] })} eventHandlers={{ click: () => onPosClick(tar.pos) }} />
        ))}
        {towers.map(tow => {
            const m = TOWER_MODES[tow.mode || 0];
            const r = (tow.mode === 5 ? 500 : tow.mode === 4 ? 60 : 200);
            const near = travelers.some(t => Math.sqrt(Math.pow(tow.pos[0] - t.pos[0], 2) + Math.pow(tow.pos[1] - t.pos[1], 2)) < (r / 111139));
            return (
                <React.Fragment key={tow.id}>
                    <Circle center={tow.pos} radius={r} pathOptions={{ color: tow.isConstructing ? '#888' : m.color, fillOpacity: near && !tow.isConstructing ? 0.25 : 0.1, weight: near && !tow.isConstructing ? 2 : 1 }} />
                    <Marker position={tow.pos} icon={L.divIcon({ className: 'tower-marker-icon', html: `<div style="text-align:center; position: relative;"><div style="font-size:26px;filter:${tow.isConstructing ? 'grayscale(1)' : (m.glow ? `drop-shadow(0 0 6px ${m.glow})` : 'none')}">${tow.isConstructing ? '🏗️' : m.emoji}</div><div style="font-size:9px;font-weight:bold;color:${tow.isConstructing ? '#666' : m.color};background:rgba(255,255,255,0.9);">${tow.isConstructing ? 'CONSTRUYENDO' : m.name}</div>${tow.isConstructing ? `<div style="position: absolute; bottom: -12px; left: 50%; transform: translateX(-50%); width: 40px; height: 5px; background: rgba(0,0,0,0.2);"><div style="width: ${Math.min(100, ((Date.now() - tow.constructionStartTime) / tow.constructionDuration) * 100)}%; height: 100%; background: #ff9800;"></div></div>` : ''}${tow.isBroken && !tow.repairUntil ? `<div style="position: absolute; top: -15px; right: -15px; font-size: 16px;">💥</div>` : ''}${tow.repairUntil ? `<div style="position: absolute; top: -20px; left: 50%; transform: translateX(-50%); background: white; padding: 2px 6px; border: 1px solid #4CAF50; font-size: 12px;">🔧 <div style="width: 40px; height: 4px; background: #eee;"><div style="width: 100%; height: 100%; background: #4CAF50; animation: repairProgress 23s linear forwards;"></div></div></div>` : ''}</div>`, iconSize: [48, 55], popupAnchor: [0, -25], iconAnchor: [24, 27] })} eventHandlers={{ click: () => !tow.isConstructing && onTowerClick(tow) }} />
                </React.Fragment>
            );
        })}
        {passiveGenerators.map(gen => (
            <React.Fragment key={gen.id}>
                <Circle center={gen.pos} radius={80} pathOptions={{ color: '#4CAF50', fillOpacity: 0.12, weight: 1, dashArray: '4, 6' }} />
                <Marker position={gen.pos} icon={bankIcon} eventHandlers={{ click: () => onPosClick(gen.pos) }} />
            </React.Fragment>
        ))}
        {goldItems.map(gold => <Marker key={gold.id} position={gold.pos} icon={goldIcon} eventHandlers={{ click: () => onPosClick(gold.pos) }} />)}
    </>
));

const ScoreOverlay = React.memo(({ travelersCount, goldScore, upgrades, showHomeMenu, onToggleHomeMenu, anyInShopRange, onOpenStore }) => (
    <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 1000, display: 'flex', gap: '10px' }}>
        <button style={{ width: '44px', height: '44px', borderRadius: '8px', backgroundColor: 'white', border: '2px solid rgba(0,0,0,0.2)', cursor: 'pointer', fontSize: '20px' }} title="Ir al Centro">🏠</button>
        <button
            onClick={onToggleHomeMenu}
            style={{ width: '44px', height: '44px', borderRadius: '8px', backgroundColor: showHomeMenu ? '#e3f2fd' : 'white', border: `2px solid ${showHomeMenu ? '#1976d2' : 'rgba(0,0,0,0.2)'}`, cursor: 'pointer', fontSize: '20px', boxShadow: showHomeMenu ? '0 0 0 2px rgba(25,118,210,0.3)' : 'none' }}
            title="Menú Mundial"
        >🌍</button>

        {anyInShopRange && (
            <button
                onClick={onOpenStore}
                style={{
                    width: '44px', height: '44px', borderRadius: '8px', backgroundColor: '#FF9800',
                    border: '2px solid #FBC02D', cursor: 'pointer', fontSize: '20px',
                    animation: 'store-btn-pulse 1.5s infinite', boxShadow: '0 0 10px rgba(251,192,45,0.5)',
                    color: 'white'
                }}
                title="Abrir Tienda (En Rango)"
            >🏪</button>
        )}

        <div style={{ height: '44px', padding: '0 12px', borderRadius: '8px', backgroundColor: 'white', border: '2px solid rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', fontWeight: 'bold' }}>✈️ {travelersCount}</div>
        <div style={{ height: '44px', padding: '0 12px', borderRadius: '8px', backgroundColor: 'white', border: '2px solid rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', fontWeight: 'bold', color: '#b8860b' }}>💰 {goldScore}</div>

        <style>{`
            @keyframes pulse-gold {
                0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(251,192,45,0.7); }
                70% { transform: scale(1.1); box-shadow: 0 0 0 10px rgba(251,192,45,0); }
                100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(251,192,45,0); }
            }
        `}</style>
    </div>
));

const WorldMenuDropdown = React.memo(({ show, onClose, onClearRoute, onGoPlanet, onGoHome, onGenerateStore }) => {
    if (!show) return null;
    const btnStyle = {
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '10px 14px', background: 'rgba(255,255,255,0.07)',
        border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px',
        color: '#fff', cursor: 'pointer', fontSize: '14px', width: '100%',
        textAlign: 'left', transition: 'background 0.15s'
    };
    return (
        <div style={{
            position: 'absolute', top: '72px', left: '20px', zIndex: 5000,
            background: 'rgba(18,24,36,0.96)', backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px',
            padding: '12px', minWidth: '220px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
                <span style={{ color: '#fff', fontWeight: 'bold', fontSize: '14px' }}>🌍 Menú Mundial</span>
                <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', fontSize: '16px', lineHeight: 1 }}>✕</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button style={btnStyle} onClick={() => { onClearRoute(); onClose(); }}
                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                    onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
                ><span>🗺️</span> Limpiar Ruta</button>
                <button style={btnStyle} onClick={() => { onGoHome(); onClose(); }}
                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                    onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
                ><span>🏠</span> Ir a Base</button>
                <button style={btnStyle} onClick={() => { onGoPlanet(); onClose(); }}
                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                    onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
                ><span>🌍</span> Ir al Planeta</button>
                <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '4px 0' }} />
                <button style={btnStyle} onClick={() => { onGenerateStore(); onClose(); }}
                    onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                    onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.07)'}
                ><span>🏪</span> Generar Tienda [G]</button>
            </div>
        </div>
    );
});

const NotificationsOverlay = React.memo(({ notifications }) => (
    <div className="global-toast-container">
        {notifications.filter(n => !n.pos).map(n => (
            <div key={n.id} className={`global-toast ${n.fading ? 'toast-exit' : 'toast-enter'}`}>{n.message}</div>
        ))}
    </div>
));

const DebugOverlay = React.memo(({ isConnected, remotePlayersCount, lastJoiner }) => (
    <div style={{ position: 'absolute', bottom: '90px', left: '0', right: '0', zIndex: 6000, backgroundColor: 'rgba(0,0,0,0.85)', color: '#fff', padding: '6px 20px', fontSize: '13px', pointerEvents: 'none', fontFamily: 'monospace', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '30px', borderTop: '2px solid rgba(255,255,255,0.1)' }}>
        <div style={{ display: 'flex', gap: '8px' }}><span>📡 Red:</span><span style={{ color: isConnected ? '#4CAF50' : '#ff9800', fontWeight: 'bold' }}>{isConnected ? 'ONLINE' : 'BUSCANDO...'}</span></div>
        <div style={{ display: 'flex', gap: '8px' }}><span>👥 Jugadores activos:</span><span style={{ color: remotePlayersCount > 0 ? '#4CAF50' : '#fff', fontWeight: 'bold' }}>{remotePlayersCount}</span></div>
        {lastJoiner && <div style={{ color: '#aaa', fontStyle: 'italic' }}>Último ingreso: <span style={{ color: '#fff', fontStyle: 'normal' }}>{lastJoiner}</span></div>}
    </div>
));

const BottomCommandCard = React.memo(({
    handleGenerateStore, setShowCreateSubmenu, showCreateSubmenu,
    handleBuyAvioneta, handleBuyAvion, handleBuyJet, handleBuyBotines, botinesCooldown,
    handleBuyTorre, handleBuyBlackHole, handleBuyTarget, handleBuyPassiveGenerator,
    handleCreateAction, handleMoveArmyMode, handleSelectMode, placementMode, handleCallArmy, goldScore, onOpenStore, travelers
}) => {
    return (
        <div style={{
            position: 'absolute', bottom: '0', left: '0', right: '0',
            backgroundColor: '#1E232B', borderTop: '2px solid #3A4656',
            padding: '6px 12px', display: 'flex', gap: '10px',
            zIndex: 4000, boxShadow: '0 -4px 15px rgba(0,0,0,0.5)',
            color: '#B2B9C5', fontFamily: 'monospace'
        }}>
            {/* Left Panel - Resources/Status (Optional, gold is on top but we could echo it here) */}
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: '110px', borderRight: '1px solid #3A4656', paddingRight: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 'bold', color: '#ffcc00', marginBottom: '5px' }}>RECURSOS</div>
                <div style={{ fontSize: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>💰 {goldScore}</div>
            </div>

            {/* Center Panel - Main Commands */}
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
                {/* Row 1 */}
                <button
                    onClick={handleSelectMode}
                    title="Selección Múltiple [S]"
                    style={{ background: placementMode === 'select' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px' }}
                >
                    🔲
                </button>
                <button
                    onClick={handleBuyAvioneta}
                    title="Avioneta [1]"
                    style={{ background: '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    🛩️
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>75</div>
                </button>
                <button
                    onClick={handleBuyAvion}
                    title="Avión [2]"
                    style={{ background: '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    ✈️
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>200</div>
                </button>
                <button
                    onClick={handleBuyJet}
                    title="Jet [3]"
                    style={{ background: '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    🚀
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>1000</div>
                </button>
                <button
                    onClick={handleMoveArmyMode}
                    title="Mover Ejército [V]"
                    style={{ background: placementMode === 'moveArmy' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px' }}
                >
                    🚩
                </button>

                {/* Row 2 */}
                <button
                    onClick={handleBuyTorre}
                    title="Construir Torre [T]"
                    style={{ background: placementMode === 'tower' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    🗼
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>75+</div>
                </button>
                <button
                    onClick={handleBuyPassiveGenerator}
                    title="Generador Pasivo"
                    style={{ background: placementMode === 'generator' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    🏦
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>500</div>
                </button>
                <button
                    onClick={handleBuyBlackHole}
                    title="Hoyo Negro [P]"
                    style={{ background: placementMode === 'portal' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', position: 'relative' }}
                >
                    🕳️
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>5k</div>
                </button>
                <button
                    onClick={handleCallArmy}
                    title="Llamar Ejército [H]"
                    style={{ background: '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px' }}
                >
                    🏠
                </button>
            </div>

            {/* Right Panel - Special Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', minWidth: '120px', borderLeft: '1px solid #3A4656', paddingLeft: '10px' }}>
                <button
                    onClick={onOpenStore}
                    title="Tienda 🏪"
                    className={travelers.some(t => t.inShopRange) ? 'store-btn-pulse' : ''}
                    style={{
                        background: travelers.some(t => t.inShopRange) ? '#FF9800' : '#2C3542',
                        border: '1px solid #4A5666',
                        color: '#FFF',
                        padding: '4px',
                        cursor: 'pointer',
                        borderRadius: '4px',
                        fontSize: '18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.3s'
                    }}
                >
                    🏪
                </button>
                <button
                    onClick={handleBuyTarget}
                    title="Tiro al Blanco [X]"
                    style={{ background: placementMode === 'target' ? '#4CAF50' : '#2C3542', border: '1px solid #4A5666', color: '#FFF', padding: '4px', cursor: 'pointer', borderRadius: '4px', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
                >
                    🎯
                    <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '10px', color: '#ffcc00' }}>10</div>
                </button>
                <button
                    onClick={handleBuyBotines}
                    disabled={botinesCooldown > 0}
                    title={`Invocar Botines [B] ${botinesCooldown > 0 ? `(${botinesCooldown}s)` : ''}`}
                    style={{
                        background: botinesCooldown > 0 ? '#1A1A1A' : '#795548',
                        border: '1px solid #4A5666', color: '#FFF', padding: '4px',
                        cursor: botinesCooldown > 0 ? 'not-allowed' : 'pointer',
                        borderRadius: '4px', fontSize: '18px', gridColumn: 'span 2',
                        position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px'
                    }}
                >
                    <span>💰</span> <span style={{ fontSize: '11px' }}>Botines</span>
                    {botinesCooldown > 0 && <div style={{ position: 'absolute', bottom: 0, left: 0, height: '3px', background: '#ff9800', width: `${(botinesCooldown / 25) * 100}% `, transition: 'width 1s linear' }}></div>}
                    {!botinesCooldown && <div style={{ position: 'absolute', bottom: '2px', right: '4px', fontSize: '9px', color: '#ffcc00' }}>50</div>}
                </button>
            </div>
        </div>
    );
});

const MapEvents = ({
    setShowHomeMenu, setShowCreateSubmenu, setActiveStoreMenu, setActiveTowerMenu,
    placementMode, setGoldScore, addNotification, setTowers, setPlacementMode,
    setPassiveGenerators, setTravelers, userLocation, setUserLocation, position, selectedTravelerIds, setSelectedTravelerIds,
    pendingPortal, setPendingPortal, setBlackHoles, setTargets, selectionBox, setSelectionBox, travelers
}) => {
    useMapEvents({
        mousedown(e) {
            if (placementMode === 'select') {
                e.target.dragging?.disable();
                setSelectionBox([[e.latlng.lat, e.latlng.lng], [e.latlng.lat, e.latlng.lng]]);
            }
        },
        mousemove(e) {
            if (placementMode === 'select') {
                setSelectionBox(prev => prev ? [prev[0], [e.latlng.lat, e.latlng.lng]] : null);
            }
        },
        mouseup(e) {
            if (placementMode === 'select') {
                e.target.dragging?.enable();
                setSelectionBox(prev => {
                    if (prev) {
                        const latMin = Math.min(prev[0][0], prev[1][0]);
                        const latMax = Math.max(prev[0][0], prev[1][0]);
                        const lngMin = Math.min(prev[0][1], prev[1][1]);
                        const lngMax = Math.max(prev[0][1], prev[1][1]);
                        const selected = travelers.filter(t => t.pos && t.pos[0] >= latMin && t.pos[0] <= latMax && t.pos[1] >= lngMin && t.pos[1] <= lngMax).map(t => t.id);
                        setSelectedTravelerIds(selected.length > 0 ? selected : []);
                        // Auto exit select mode after finishing
                        setTimeout(() => setPlacementMode(null), 10);
                    }
                    return null;
                });
            }
        },
        locationfound(e) {
            setUserLocation([e.latlng.lat, e.latlng.lng]);
        },
        click(e) {
            // Improved guard: Ignore clicks on ANY game marker icon to avoid accidental move orders
            const target = e.originalEvent?.target;
            if (target && (target.closest('.leaflet-marker-icon') || target.closest('.waypoint-store-icon') || target.closest('.planet-gps-icon') || target.closest('.tower-marker-icon') || target.closest('.remote-planet-icon'))) {
                return;
            }

            setShowHomeMenu(false);
            setShowCreateSubmenu(false);
            setActiveStoreMenu(null);
            setActiveTowerMenu(null);
            const { lat, lng } = e.latlng;
            const newPoint = [lat, lng];

            if (placementMode === 'tower') {
                setGoldScore(prev => prev - 75);
                addNotification("- 💰 75 (Nueva Torre 🗼)", newPoint);
                setTowers(prev => [...prev, {
                    id: Date.now(), pos: newPoint, mode: 0, isConstructing: true,
                    constructionStartTime: Date.now(), constructionDuration: 10000, pendingMode: null
                }]);
                setPlacementMode(null);
                return;
            }
            if (placementMode === 'generator') {
                setGoldScore(prev => prev - 500);
                addNotification("- 💰 500 (Generador Pasivo 🏦)", newPoint);
                setPassiveGenerators(prev => [...prev, { id: Date.now(), pos: newPoint }]);
                setPlacementMode(null);
                return;
            }
            if (placementMode === 'moveArmy') {
                setTravelers(prev => prev.map(t => {
                    const parkAngle = Math.random() * Math.PI * 2;
                    const parkRadius = Math.random() * 0.0006;
                    const randomizedGroupPos = [newPoint[0] + Math.cos(parkAngle) * parkRadius, newPoint[1] + Math.sin(parkAngle) * parkRadius];
                    if (!t.pos) {
                        return { ...t, pos: userLocation || position, targetPos: randomizedGroupPos, waypoints: [] };
                    } else if (!t.targetPos && t.waypoints.length === 0) {
                        return { ...t, targetPos: randomizedGroupPos, waypoints: [] };
                    } else {
                        return { ...t, waypoints: [...t.waypoints, randomizedGroupPos] };
                    }
                }));
                // Do NOT setPlacementMode(null) to allow continuous drawing
                return;
            }
            if (placementMode === 'portal') {
                if (!pendingPortal) {
                    setPendingPortal(newPoint);
                    addNotification("📍 Punto 1 fijado 🌀", newPoint);
                } else {
                    setBlackHoles(prev => [...prev, { id: Date.now(), p1: pendingPortal, p2: newPoint }]);
                    setGoldScore(prev => prev - 5000);
                    addNotification("- 💰 5000 (Portal Vinculado 🌀)", newPoint);
                    setPendingPortal(null);
                    setPlacementMode(null);
                }
                return;
            }
            if (placementMode === 'target') {
                setTargets(prev => [...prev, { id: Date.now(), pos: newPoint }]);
                setGoldScore(prev => prev - 10);
                addNotification("- 💰 10 (Nueva Diana 🎯)", newPoint);
                setPlacementMode(null);
                return;
            }
            if (selectedTravelerIds && selectedTravelerIds.length > 0) {
                setTravelers(prev => prev.map(t => selectedTravelerIds.includes(t.id) ? (!t.pos ? { ...t, pos: userLocation || position, targetPos: newPoint } : { ...t, waypoints: [...t.waypoints, newPoint] }) : t));
            }
        },
        contextmenu() {
            if (selectedTravelerIds && selectedTravelerIds.length > 0) {
                setTravelers(prev => prev.map(t => selectedTravelerIds.includes(t.id) ? { ...t, waypoints: [], targetPos: null } : t));
            }
        },
        dblclick() {
            if (selectedTravelerIds && selectedTravelerIds.length > 0) {
                setTravelers(prev => prev.map(t => selectedTravelerIds.includes(t.id) ? { ...t, waypoints: [], targetPos: null } : t));
            }
        }
    });
    return null;
};


const MapApp = ({ isOpen, onClose, isMinimized, onMinimize, onStartClick, style, onMouseDown }) => {
    // Default position (e.g., center of the world or a specific city)
    const position = [51.505, -0.09]; // London as default

    const [userLocation, setUserLocation] = useState(null);
    const [isLocating, setIsLocating] = useState(false);
    const [airplaneRotation, setAirplaneRotation] = useState(0);
    const [showHomeMenu, setShowHomeMenu] = useState(false);
    const [showCreateSubmenu, setShowCreateSubmenu] = useState(false);

    // Manage multiple travelers (airplanes)
    // Structure: { id, pos, targetPos, waypoints, rotation }
    const [travelers, setTravelers] = useState([]);
    const [selectedTravelerIds, setSelectedTravelerIds] = useState([]);
    const [selectionBox, setSelectionBox] = useState(null); // [[lat, lng], [lat, lng]]
    const [activeStoreMenu, setActiveStoreMenu] = useState(null); // { travelerId, storeId, storePos }
    const [pendingStoreMenu, setPendingStoreMenu] = useState(null); // { travelerId, storeId, storePos }
    const [stores, setStores] = useState([]);
    const [goldScore, setGoldScore] = useState(500);
    const [goldItems, setGoldItems] = useState([]);
    const [speedMultiplier, setSpeedMultiplier] = useState(1);
    const [upgrades, setUpgrades] = useState([]); // { id, type, startTime, duration, status: 'pending' | 'active', storeId }
    const [notifications, setNotifications] = useState([]); // { id, message, fading: boolean }
    const [towers, setTowers] = useState([]);
    const [diamond, setDiamond] = useState(null); // { id, pos }
    const [targets, setTargets] = useState([]); // Array of { id, pos }
    const [blackHoles, setBlackHoles] = useState([]); // Array of { id, p1, p2 }
    const [pendingPortal, setPendingPortal] = useState(null); // Position of first click
    const [placementMode, setPlacementMode] = useState(null);
    const [goldProgression, setGoldProgression] = useState(0);
    const [botinesCooldown, setBotinesCooldown] = useState(0);
    const [passiveGenerators, setPassiveGenerators] = useState([]); // { id, pos }
    const [activeTowerMenu, setActiveTowerMenu] = useState(null); // { id, pos }
    const [activeLasers, setActiveLasers] = useState([]); // { id, startPos, endPos, timestamp }
    const [explosions, setExplosions] = useState([]); // { id, pos, timestamp }
    const PLANET_POS = [20.0, 0.0]; // Fixed planet position (center of map)
    const [planet, setPlanet] = useState({ hp: 1000, maxHp: 1000, pos: PLANET_POS });
    const planetRef = useRef({ hp: 1000, maxHp: 1000, pos: PLANET_POS });
    const [gameOver, setGameOver] = useState(false); // { killerName } or false
    const mapRef = useRef(null);
    const travelerRef = useRef(null);

    // Compass/Gyro refs for airplane rotation
    const targetHeadingRef = useRef(null);
    const animationFrameIdRef = useRef(null);
    const rotationRef = useRef(0); // Internal source of truth for LERP
    const initializeStoresRef = useRef(false);
    const frameCountRef = useRef(0);
    const handlersRef = useRef({}); // Stable ref for hotkey handlers
    const [lastJoiner, setLastJoiner] = useState(null);
    const localUserIdRef = useRef(null);
    const remotePlayersRef = useRef({});

    const handleCombatEvent = useCallback((type, data) => {
        const localUserId = localUserIdRef.current;
        const remotePlayers = remotePlayersRef.current;

        if (type === 'shoot') {
            setActiveLasers(prev => [...prev, {
                id: Date.now() + Math.random(),
                shooterUserId: data.userId,
                shooterTravelerId: data.shooterId,
                targetUserId: data.targetUserId,
                targetTravelerId: data.targetId,
                timestamp: Date.now()
            }]);
        } else if (type === 'hit') {
            console.log(`[Combat] Received hit event for targetId: ${data.targetId}, damage: ${data.damage}`);
            setTravelers(prev => prev.map(t => {
                if (t.id === data.targetId) {
                    const maxHp = t.maxHp || 125;
                    const newHp = Math.max(0, (t.hp || maxHp) - data.damage);
                    console.log(`[Combat] Local traveler ${t.id} HP: ${t.hp} -> ${newHp}`);
                    if (newHp <= 1 && (t.hp || maxHp) > 1) {
                        setExplosions(exp => [...exp, { id: Date.now() + Math.random(), pos: t.pos, timestamp: Date.now() }]);
                        addNotification("💥 ¡Tu nave fue destruida!", t.pos);
                    } else if (newHp > 1 && newHp < (t.hp || maxHp)) {
                        return { ...t, hp: newHp, lastDamage: Date.now() };
                    }
                    return { ...t, hp: newHp };
                }
                return t;
            }).filter(t => t.hp > 1)); // DESTROY AT 1 HP

            if (selectedTravelerId === data.targetId) {
                // If the selected traveler was killed, deselect
                setTravelers(prev => {
                    const stillExists = prev.some(t => t.id === data.targetId);
                    if (!stillExists) {
                        setSelectedTravelerId(null);
                    }
                    return prev;
                });
            }
        } else if (type === 'destroy') {
            // Remote destroy — remove the plane from local travelers too (defensive, in case we ARE the target)
            console.log('[Combat] Destroy event received — removing traveler:', data.targetId);
            setTravelers(prev => prev.filter(t => t.id !== data.targetId));
            // Also clean remotePlayers of dead plane
            if (selectedTravelerId === data.targetId) setSelectedTravelerId(null);
        } else if (type === 'planet_damage') {
            // Check for Planet Shield (Mode 9)
            const hasShield = towers.some(tow => (tow.mode === 9) && !tow.isConstructing && !tow.isBroken && !tow.repairUntil);
            let damage = data.damage || 0;
            if (hasShield && data.userId === localUserId) {
                damage = Math.floor(damage * 0.8); // 20% absorption
                addNotification(`🛡️ ¡Escudo absorbió daño!`);
            }

            // For everyone: show visual feedback if we have the position
            const targetPos = data.userId === localUserId ? planetRef.current.pos : (remotePlayers[data.userId]?.planet?.pos);
            if (targetPos) {
                // Potential for visual shake or minor explosion here
            }

            if (data.userId === localUserId) {
                setPlanet(prev => {
                    // Use damage instead of data.newHp for local calculation to apply shield
                    const newHp = Math.max(0, prev.hp - (damage || (prev.hp - data.newHp)));
                    planetRef.current = { ...prev, hp: newHp };
                    return { ...prev, hp: newHp };
                });
            }
        } else if (type === 'planet_destroyed') {
            const isMe = data.userId === localUserId;
            const pPos = isMe ? planetRef.current.pos : (remotePlayers[data.userId]?.planet?.pos);

            if (pPos) {
                // Multiple explosions for dramatic effect
                for (let i = 0; i < 8; i++) {
                    setTimeout(() => {
                        setExplosions(exp => [...exp, {
                            id: Date.now() + Math.random(),
                            pos: [pPos[0] + (Math.random() - 0.5) * 0.0015, pPos[1] + (Math.random() - 0.5) * 0.0015],
                            timestamp: Date.now()
                        }]);
                    }, i * 150);
                }
                addNotification(`💥 ¡La base de ${isMe ? 'tu equipo' : (data.username || 'un piloto')} ha sido destruida!`, pPos);
            }

            if (isMe) {
                setPlanet(prev => ({ ...prev, hp: 1 }));
                planetRef.current = { ...planetRef.current, hp: 1 };
                setGameOver(data.killerName || 'Un piloto desconocido');
            }
        } else if (type === 'planet_reset') {
            const isMe = data.userId === localUserId;
            if (isMe) {
                const defaultPos = data.pos || userLocation || PLANET_POS;
                setPlanet({ hp: 1000, maxHp: 1000, pos: defaultPos });
                planetRef.current = { hp: 1000, maxHp: 1000, pos: defaultPos };
                setGameOver(false);

                // --- FACTORY RESET LOCAL SESSION ---
                setTravelers([]);
                setUpgrades([]);
                setTowers([]);
                setPassiveGenerators([]);
                setTargets([]);
                setBlackHoles([]);
                setGoldScore(500);
                setGoldProgression(0);
                setBotinesCooldown(0);
                setSelectedTravelerIds([]);

                // Close all UI
                setShowHomeMenu(false);
                setShowCreateSubmenu(false);
                setActiveStoreMenu(null);
                setPendingStoreMenu(null);
                setActiveTowerMenu(null);
                setPlacementMode(null);

                addNotification("🌍 ¡Tu base ha sido regenerada!");
            } else {
                addNotification(`🌍 La base de ${data.username || 'un piloto'} ha reaparecido`);
            }
        }
    }, [selectedTravelerIds, towers]); // localUserId and remotePlayers removed from dependencies

    const { isConnected, remotePlayers, sendCombatEvent, sendDestroyEvent, sendPlanetDamage, sendPlanetReset, localUserId } = useMapSocket(travelers, planet, isOpen, (newUsername) => {
        addNotification(`👤 ${newUsername} se ha unido al mapa`);
        setLastJoiner(newUsername);
    }, handleCombatEvent);

    // Sync socket refs
    useEffect(() => { localUserIdRef.current = localUserId; }, [localUserId]);
    useEffect(() => { remotePlayersRef.current = remotePlayers; }, [remotePlayers]);

    // Cleanup old lasers and explosions
    useEffect(() => {
        const interval = setInterval(() => {
            const now = Date.now();
            setActiveLasers(prev => prev.filter(l => now - l.timestamp < 300));
            setExplosions(prev => prev.filter(e => now - e.timestamp < 1000));
        }, 50);
        return () => clearInterval(interval);
    }, []);

    const usernameRef = useRef(localStorage.getItem('chat_username') || 'Piloto Anónimo');
    const userIdRef = useRef(localStorage.getItem('chat_userid') || Date.now().toString());

    // Race-condition guards: updated synchronously, not waiting for React state
    const boostGrantedRef = useRef({}); // { [travelerId]: boostedUntilTimestamp }
    const diamondCollectedRef = useRef(null); // id of diamond currently being collected
    const goldCollectingRef = useRef(new Set()); // set of gold ids being collected
    const towerAbsorptionAccumulatorRef = useRef({}); // { [towerId]: { amount, isFortress, pos } }
    const towerAbsorptionTimeoutRef = useRef({}); // { [towerId]: timeoutId }

    // Auto-locate user on open
    const handleLocate = useCallback(() => {
        setIsLocating(true);
        if (mapRef.current) {
            mapRef.current.locate({ setView: true, maxZoom: 16 });
        } else if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const newPos = [pos.coords.latitude, pos.coords.longitude];
                    setUserLocation(newPos);
                    mapRef.current?.setView(newPos, 16);
                    setIsLocating(false);
                },
                (err) => {
                    console.warn(`ERROR(${err.code}): ${err.message}`);
                    setIsLocating(false);
                },
                { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
            );
        } else {
            setIsLocating(false);
        }
    }, [setUserLocation]);

    useEffect(() => {
        if (isOpen) {
            handleLocate();
        }
    }, [isOpen, handleLocate]);

    // Initial stores generation when GPS location is found
    useEffect(() => {
        if (userLocation && !initializeStoresRef.current) {
            initializeStoresRef.current = true;
            const angle = Math.random() * Math.PI * 2;
            const radius = 0.0045 + Math.random() * 0.0045; // Between 500m and 1km
            const storePos = [
                userLocation[0] + Math.cos(angle) * radius,
                userLocation[1] + Math.sin(angle) * radius
            ];
            setStores([{ id: Date.now(), pos: storePos }]);

            // Anchor planet to the player's GPS location
            setPlanet(prev => ({ ...prev, pos: userLocation }));
            planetRef.current = { ...planetRef.current, pos: userLocation };

            // Initial gold spawn
            spawnGoldBatch(userLocation || position, 0, true);

            // Spawn first diamond
            spawnDiamond(userLocation);

            // Spawn initial Avioneta (🛩️)
            const initialId = Date.now();
            setTravelers([{
                id: initialId,
                pos: userLocation,
                targetPos: null,
                waypoints: [],
                rotation: 0,
                type: 'avioneta',
                hp: 10,
                maxHp: 10,
                fuel: 10000,      // 1 fuel per meter, starts with 10,000 m range
                maxFuel: 10000
            }]);
            setSelectedTravelerIds([initialId]);
        }
    }, [userLocation]);


    // Handle compass (device orientation) specifically for the airplane marker
    useEffect(() => {
        const handleOrientation = (e) => {
            let heading = null;
            if (e.webkitCompassHeading !== undefined && e.webkitCompassHeading !== null) {
                heading = e.webkitCompassHeading;
            } else if (e.alpha !== null) {
                heading = (e.absolute || e.type === 'deviceorientationabsolute')
                    ? 360 - e.alpha
                    : e.alpha;
            }

            if (heading !== null) {
                targetHeadingRef.current = heading; // Positive heading for clockwise rotation
            }
        };

        const setupOrientation = async () => {
            if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
                try {
                    const permission = await DeviceOrientationEvent.requestPermission();
                    if (permission === 'granted') {
                        window.addEventListener('deviceorientation', handleOrientation, true);
                    }
                } catch (e) {
                    console.error('Error requesting orientation permission:', e);
                }
            } else {
                window.addEventListener('deviceorientationabsolute', handleOrientation, true);
                window.addEventListener('deviceorientation', handleOrientation, true);
            }
        };

        setupOrientation();

        return () => {
            window.removeEventListener('deviceorientation', handleOrientation, true);
            window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
        };
    }, []);

    // Animation loop for smooth airplane rotation (LERP)
    useEffect(() => {
        const updateLoop = () => {
            if (targetHeadingRef.current !== null) {
                setAirplaneRotation(prev => {
                    let current = prev;
                    let target = targetHeadingRef.current;

                    let delta = target - (current % 360);
                    while (delta > 180) delta -= 360;
                    while (delta < -180) delta += 360;

                    const smoothing = 0.15; // Slightly faster for marker
                    const next = current + delta * smoothing;

                    if (Math.abs(next - prev) < 0.01) {
                        animationFrameIdRef.current = requestAnimationFrame(updateLoop);
                        return prev;
                    }

                    rotationRef.current = next;
                    return next;
                });
            }
            animationFrameIdRef.current = requestAnimationFrame(updateLoop);
        };

        animationFrameIdRef.current = requestAnimationFrame(updateLoop);

        return () => {
            if (animationFrameIdRef.current) cancelAnimationFrame(animationFrameIdRef.current);
        };
    }, []);

    // Timer logic for upgrades
    useEffect(() => {
        const interval = setInterval(() => {
            const now = Date.now();
            let changed = false;
            let hasPending = false;

            setUpgrades(prev => {
                const next = prev.map(u => {
                    if (u.status === 'pending') {
                        hasPending = true;
                        if (now - u.startTime >= u.duration) {
                            changed = true;
                            // Add activatedAt timestamp to track HUD visibility duration
                            return { ...u, status: 'active', activatedAt: now };
                        }
                    } else if (u.status === 'active') {
                        if (now - u.activatedAt >= 5000) { // Disappear after 5s
                            changed = true;
                            return { ...u, status: 'expired' };
                        }
                    }
                    return u;
                });

                if (changed) {
                    // Constant bonus from all purchased upgrades (active or expired)
                    const totalSpeedUpgrades = next.filter(u => u.type === 'speed' && (u.status === 'active' || u.status === 'expired')).length;
                    setSpeedMultiplier(1 + (totalSpeedUpgrades * 0.5));
                }

                // Return a new array if something changed OR if we have pending items (to update progress bars)
                // or active items (to keep the 5s timer accurate in the UI if needed, though here we just need re-render on status change)
                if (changed || hasPending || prev.some(u => u.status === 'active')) return [...next];
                return prev;
            });
        }, 100); // Update every 100ms for smooth progress bars

        return () => clearInterval(interval);
    }, []);

    const addNotification = (message, pos = null) => {
        const id = Date.now() + Math.random(); // Guaranteed unique
        setNotifications(prev => [...prev, { id, message, pos, fading: false }]);

        // Start fading after 2.5s
        setTimeout(() => {
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, fading: true } : n));
        }, 2500);

        // Remove after 3s
        setTimeout(() => {
            setNotifications(prev => prev.filter(n => n.id !== id));
        }, 3000);
    };

    const goldProgressionRef = useRef(0);
    useEffect(() => { goldProgressionRef.current = goldProgression; }, [goldProgression]);

    // Timer for Botines cooldown
    useEffect(() => {
        if (botinesCooldown <= 0) return;
        const timer = setInterval(() => {
            setBotinesCooldown(prev => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [botinesCooldown]);

    // Automatic Gold Spawning every 25 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            const center = userLocation || position;
            spawnGoldBatch(center, goldProgressionRef.current, true);
            addNotification("💰 ¡Nuevos botines han aparecido!", center);
        }, 25000);

        return () => clearInterval(interval);
    }, [userLocation, position]);

    // Airplane Pathfinders Animation Loop for multiple travelers
    useEffect(() => {
        if (travelers.length === 0) return;

        const baseSpeed = 0.000037;
        const boostThresholdEnergy = 0.0018;
        const boostThresholdTurbo = 0.00055;
        const needsUpdate = travelers.some(t => t.targetPos || t.waypoints.length > 0) || (towers.length > 0 && goldItems.length > 0);

        if (!needsUpdate && Object.keys(remotePlayers).length === 0) return;

        const animId = requestAnimationFrame(() => {
            frameCountRef.current++;
            const isThrottledFrame = frameCountRef.current % 6 === 0;
            const now = Date.now();

            // 1. Gold attraction by towers
            if (isThrottledFrame && towers.length > 0 && goldItems.length > 0) {
                setGoldItems(prevGold => {
                    let changed = false;
                    const nextGold = prevGold.map(gold => {
                        if (goldCollectingRef.current.has(gold.id)) return gold;
                        const closestTower = towers.reduce((best, tower) => {
                            if (tower.isConstructing) return best;
                            const mode = tower.mode || 0;
                            if (mode !== 0 && mode !== 5) return best;
                            const threshold = mode === 5 ? 0.0045 : 0.0018;
                            const dLat = gold.pos[0] - tower.pos[0];
                            const dLng = gold.pos[1] - tower.pos[1];
                            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
                            if (dist < threshold && (!best || dist < best.dist)) return { tower, dist };
                            return best;
                        }, null);

                        if (closestTower) {
                            changed = true;
                            const towerPos = closestTower.tower.pos;
                            if (closestTower.dist < 0.00015) {
                                goldCollectingRef.current.add(gold.id);
                                const isFortress = (closestTower.tower.mode || 0) === 5;
                                const amount = isFortress ? 75 : 50;
                                const towerId = closestTower.tower.id;
                                if (!towerAbsorptionAccumulatorRef.current[towerId]) {
                                    towerAbsorptionAccumulatorRef.current[towerId] = { amount: 0, isFortress, pos: towerPos };
                                }
                                towerAbsorptionAccumulatorRef.current[towerId].amount += amount;
                                if (!towerAbsorptionTimeoutRef.current[towerId]) {
                                    towerAbsorptionTimeoutRef.current[towerId] = setTimeout(() => {
                                        const acc = towerAbsorptionAccumulatorRef.current[towerId];
                                        if (acc && acc.amount > 0) {
                                            setGoldScore(s => s + acc.amount);
                                            addNotification(acc.isFortress ? `🛡️ ¡Absorbido! +💰 ${acc.amount}` : `🧲 ¡Atraído! +💰 ${acc.amount}`, acc.pos);
                                            acc.amount = 0;
                                        }
                                        delete towerAbsorptionTimeoutRef.current[towerId];
                                    }, 500);
                                }
                                setTimeout(() => {
                                    setGoldProgression(p => p + 1);
                                    setGoldItems(gPrev => gPrev.filter(g => g.id !== gold.id));
                                    goldCollectingRef.current.delete(gold.id);
                                }, 0);
                                return { ...gold, absorbed: true };
                            }
                            const moveSpeed = 0.15;
                            return { ...gold, pos: [gold.pos[0] + (towerPos[0] - gold.pos[0]) * moveSpeed, gold.pos[1] + (towerPos[1] - gold.pos[1]) * moveSpeed] };
                        }
                        return gold;
                    }).filter(g => !g.absorbed);
                    return changed ? nextGold : prevGold;
                });
            }

            // 1b. Tower Combat (Artillería, Sniper, Médico)
            if (isThrottledFrame && towers.length > 0) {
                towers.forEach(tower => {
                    if (tower.isConstructing || tower.isBroken || tower.repairUntil) return;
                    const mode = tower.mode || 0;

                    // Artillería (6) or Sniper (7) - Attack Remote Players
                    if (mode === 6 || mode === 7) {
                        const range = mode === 6 ? 0.00225 : 0.0054; // ~250m and ~600m
                        const cooldown = mode === 6 ? 1500 : 4000;
                        const damage = mode === 6 ? 15 : 50;

                        if (now - (tower.lastShot || 0) > cooldown) {
                            let closestEnemy = null;
                            let minDist = range;

                            Object.entries(remotePlayers).forEach(([uId, rp]) => {
                                if (!rp.travelers) return;
                                rp.travelers.forEach(rt => {
                                    const dist = Math.sqrt(Math.pow(rt.pos[0] - tower.pos[0], 2) + Math.pow(rt.pos[1] - tower.pos[1], 2));
                                    if (dist < minDist) {
                                        minDist = dist;
                                        closestEnemy = { uId, rt };
                                    }
                                });
                            });

                            if (closestEnemy) {
                                tower.lastShot = now;
                                sendCombatEvent('hit', { targetUserId: closestEnemy.uId, targetId: closestEnemy.rt.id, damage });
                                setActiveLasers(prev => [...prev, {
                                    id: now + Math.random(),
                                    startPos: tower.pos,
                                    endPos: closestEnemy.rt.pos,
                                    isStatic: true,
                                    color: mode === 6 ? '#f44336' : '#ffeb3b',
                                    timestamp: now
                                }]);
                            }
                        }
                    }

                    // Médico (8) - Heal Local Travelers
                    if (mode === 8) {
                        const range = 0.0018; // ~200m
                        const cooldown = 2000;
                        const healAmount = 10;

                        if (now - (tower.lastShot || 0) > cooldown) {
                            const injuredTraveler = travelers.find(t => t.hp < t.maxHp && Math.sqrt(Math.pow(t.pos[0] - tower.pos[0], 2) + Math.pow(t.pos[1] - tower.pos[1], 2)) < range);

                            if (injuredTraveler) {
                                tower.lastShot = now;
                                setTravelers(prev => prev.map(t => t.id === injuredTraveler.id ? { ...t, hp: Math.min(t.maxHp, t.hp + healAmount) } : t));
                                setActiveLasers(prev => [...prev, {
                                    id: now + Math.random(),
                                    startPos: tower.pos,
                                    endPos: injuredTraveler.pos,
                                    isStatic: true,
                                    color: '#e91e63',
                                    timestamp: now
                                }]);
                                addNotification(`🩹 Reparando ${injuredTraveler.type}`, tower.pos);
                            }
                        }
                    }
                });
            }

            // 2. Combined Traveler Pass: Movement, PvP Combat, and Planet Attack
            setTravelers(prevTravelers => {
                let anyChanges = false;
                const nextTravelers = prevTravelers.map(t => {
                    if (!t.pos || t.hp <= 1) return t;

                    let updatedT = { ...t };
                    let moved = false;
                    const [currLat, currLng] = t.pos;

                    // --- MOVEMENT & PHYSICS ---
                    let currentTarget = t.targetPos;
                    if (!currentTarget && t.waypoints.length > 0) {
                        currentTarget = t.waypoints[0];
                        updatedT.targetPos = currentTarget;
                        updatedT.waypoints = t.waypoints.slice(1);
                        anyChanges = true;
                    }

                    if (currentTarget) {
                        const now2 = Date.now();
                        let bUntil = boostGrantedRef.current[t.id] || t.boostedUntil || 0;
                        let bMult = (now2 < bUntil) ? (t.boostMult || 1) : 1;
                        if (isThrottledFrame && now2 >= bUntil) {
                            for (const tower of towers) {
                                const mode = tower.mode || 0;
                                if (mode !== 1 && mode !== 4) continue;
                                const dist = Math.sqrt(Math.pow(tower.pos[0] - currLat, 2) + Math.pow(tower.pos[1] - currLng, 2));
                                const thresh = mode === 4 ? boostThresholdTurbo : boostThresholdEnergy;
                                if (dist < thresh) {
                                    bUntil = now2 + (mode === 4 ? 20000 : 30000);
                                    bMult = mode === 4 ? 3 : 2;
                                    boostGrantedRef.current[t.id] = bUntil;
                                    setTimeout(() => addNotification(mode === 4 ? '🚀 ¡Turbo! x3' : '⚡ ¡Impulso! x2'), 0);
                                    break;
                                }
                            }
                        }

                        const tSpeed = baseSpeed * speedMultiplier * bMult * (t.type === 'avioneta' ? 0.28 : (t.type === 'jet' ? 2.66 : 1));
                        const dLat = currentTarget[0] - currLat;
                        const dLng = currentTarget[1] - currLng;
                        const distance = Math.sqrt(dLat * dLat + dLng * dLng);

                        if (distance < tSpeed || distance < 0.000001) {
                            updatedT.pos = currentTarget;
                            updatedT.targetPos = null;
                            updatedT.rotation = 90 - (Math.atan2(dLat, dLng) * 180 / Math.PI);
                        } else {
                            const nextLat = currLat + (dLat / distance) * tSpeed;
                            const nextLng = currLng + (dLng / distance) * tSpeed;
                            const metersMoved = tSpeed * 111000;
                            const fuel = Math.max(0, (t.fuel !== undefined ? t.fuel : 10000) - metersMoved);

                            if (fuel <= 0) {
                                updatedT.fuel = 0;
                                updatedT.targetPos = null;
                                updatedT.waypoints = [];
                            } else {
                                updatedT.pos = [nextLat, nextLng];
                                updatedT.rotation = 90 - (Math.atan2(dLat, dLng) * 180 / Math.PI);
                                updatedT.fuel = fuel;

                                // Gold cost logic: 1 gold per 100 meters
                                updatedT.distanceAccumulator = (updatedT.distanceAccumulator || 0) + metersMoved;
                                if (updatedT.distanceAccumulator >= 100) {
                                    const coinsToDeduct = Math.floor(updatedT.distanceAccumulator / 100);
                                    updatedT.distanceAccumulator -= coinsToDeduct * 100;

                                    // Deduct gold score asynchronously to avoid state update during render warning
                                    setTimeout(() => {
                                        setGoldScore(prev => Math.max(0, prev - coinsToDeduct));
                                    }, 0);
                                }
                            }
                        }
                        updatedT.boostedUntil = bUntil;
                        updatedT.boostMult = bMult;
                        moved = true;
                        anyChanges = true;
                    }

                    // --- COMBAT (PvP & Planet) ---
                    if (isThrottledFrame) {
                        // PvP Auto-Aim
                        if (Object.keys(remotePlayers).length > 0 && now - (t.lastShot || 0) > 3000) {
                            let closestE = null;
                            let minD = 0.002; // Range
                            Object.entries(remotePlayers).forEach(([rId, rp]) => {
                                if (!rp.travelers) return;
                                rp.travelers.forEach(rt => {
                                    const dist = Math.sqrt(Math.pow(rt.pos[0] - updatedT.pos[0], 2) + Math.pow(rt.pos[1] - updatedT.pos[1], 2));
                                    if (dist < minD) {
                                        let bearing = (Math.atan2(rt.pos[1] - updatedT.pos[1], rt.pos[0] - updatedT.pos[0]) * 180 / Math.PI);
                                        if (bearing < 0) bearing += 360;
                                        let angleDiff = Math.abs(bearing - updatedT.rotation);
                                        if (angleDiff > 180) angleDiff = 360 - angleDiff;
                                        if (angleDiff <= 30) { minD = dist; closestE = { rId, rt }; }
                                    }
                                });
                            });
                            if (closestE) {
                                updatedT.lastShot = now;
                                sendCombatEvent('shoot', { shooterId: t.id, targetUserId: closestE.rId, targetId: closestE.rt.id, damage: 25 });
                                sendCombatEvent('hit', { targetUserId: closestE.rId, targetId: closestE.rt.id, damage: 25 });
                                setActiveLasers(prev => [...prev, { id: now + Math.random(), shooterUserId: localUserId, shooterTravelerId: t.id, targetUserId: closestE.rId, targetTravelerId: closestE.rt.id, timestamp: now }]);
                                anyChanges = true;
                            }
                        }

                        // Enemy Planet Attack
                        if (isConnected && now - (updatedT.lastPlanetShot || 0) > 3000) {
                            let planetTargetId = null;
                            let planetPos = null;
                            let planetHp = 0;
                            for (const [uId, player] of Object.entries(remotePlayers)) {
                                if (player.planet?.pos) {
                                    const dist = Math.sqrt(Math.pow(player.planet.pos[0] - updatedT.pos[0], 2) + Math.pow(player.planet.pos[1] - updatedT.pos[1], 2));
                                    if (dist < 0.0045) {
                                        let bearing = (Math.atan2(player.planet.pos[1] - updatedT.pos[1], player.planet.pos[0] - updatedT.pos[0]) * 180 / Math.PI);
                                        if (bearing < 0) bearing += 360;
                                        let angleDiff = Math.abs(bearing - (updatedT.rotation || 0));
                                        if (angleDiff > 180) angleDiff = 360 - angleDiff;
                                        if (angleDiff <= 45) { planetTargetId = uId; planetPos = player.planet.pos; planetHp = player.planet.hp || 0; break; }
                                    }
                                }
                            }
                            if (planetTargetId && planetHp > 1) {
                                updatedT.lastPlanetShot = now;
                                anyChanges = true;
                                sendPlanetDamage(25, Math.max(1, planetHp - 25), planetTargetId);
                                setActiveLasers(prev => [...prev, { id: now + Math.random(), startPos: updatedT.pos, endPos: planetPos, isStatic: true, color: '#ff4444', timestamp: now }]);
                            }
                        }
                    }

                    // --- PROXIMITY STORE DETECTION ---
                    if (isThrottledFrame) {
                        const nearestStore = stores.find(s => Math.sqrt(Math.pow(s.pos[0] - updatedT.pos[0], 2) + Math.pow(s.pos[1] - updatedT.pos[1], 2)) < 0.00027);
                        if (nearestStore) {
                            updatedT.inShopRange = true;
                        } else {
                            updatedT.inShopRange = false;
                        }
                    }

                    return updatedT;
                });

                // Auto-close if no travelers are in range of the active store (lenient 50m range for closure)
                if (isThrottledFrame) {
                    if (activeStoreMenu) {
                        const anyInRange = nextTravelers.some(t => t.pos && Math.sqrt(Math.pow(activeStoreMenu.storePos[0] - t.pos[0], 2) + Math.pow(activeStoreMenu.storePos[1] - t.pos[1], 2)) < 0.0009);
                        if (!anyInRange) {
                            setActiveStoreMenu(null);
                            addNotification("👋 Saliendo de la zona comercial");
                        }
                    }
                    if (pendingStoreMenu) {
                        const anyInRange = nextTravelers.some(t => t.pos && Math.sqrt(Math.pow(pendingStoreMenu.storePos[0] - t.pos[0], 2) + Math.pow(pendingStoreMenu.storePos[1] - t.pos[1], 2)) < 0.0009);
                        if (!anyInRange) {
                            setPendingStoreMenu(null);
                        }
                    }
                }

                return anyChanges ? nextTravelers : prevTravelers;
            });

            // 3. Black Hole, Gold & Target Collection Pass (Throttled for performance)
            if (isThrottledFrame) {
                // Gold Collection
                setGoldItems(prevGolds => {
                    let changed = false;
                    const nextGolds = prevGolds.map(g => {
                        if (goldCollectingRef.current.has(g.id)) return g;
                        const travelerHitting = travelers.find(t => t.pos && Math.sqrt(Math.pow(g.pos[0] - t.pos[0], 2) + Math.pow(g.pos[1] - t.pos[1], 2)) < 0.00015);
                        if (travelerHitting) {
                            goldCollectingRef.current.add(g.id);
                            setTimeout(() => {
                                setGoldScore(s => s + 50);
                                setGoldItems(gs => gs.filter(gi => gi.id !== g.id));
                                goldCollectingRef.current.delete(g.id);
                            }, 0);
                            changed = true;
                            return { ...g, collected: true };
                        }
                        return g;
                    }).filter(g => !g.collected);
                    return changed ? nextGolds : prevGolds;
                });

                // Target Practice Shooting
                if (targets.length > 0) {
                    const hitT = targets.find(target => {
                        if (target.lastHit && now - target.lastHit < 2000) return false;
                        return travelers.some(t => t.pos && Math.sqrt(Math.pow(t.pos[0] - target.pos[0], 2) + Math.pow(t.pos[1] - target.pos[1], 2)) < 0.00015);
                    });
                    if (hitT) {
                        setTargets(prev => prev.map(t => t.id === hitT.id ? { ...t, lastHit: now } : t));
                        setGoldScore(s => s + 25);
                        setTimeout(() => addNotification("🎯 ¡Blanco impactado! + 💰 25"), 0);
                    }
                }

                // Diamond Collection & Respawn
                if (diamond && diamondCollectedRef.current !== diamond.id) {
                    const collector = travelers.find(t => t.pos && Math.sqrt(Math.pow(diamond.pos[0] - t.pos[0], 2) + Math.pow(diamond.pos[1] - t.pos[1], 2)) < 0.00015);
                    if (collector) {
                        diamondCollectedRef.current = diamond.id;
                        setGoldScore(s => s + 1000);
                        setTimeout(() => addNotification("💎 ¡Diamante encontrado! + 💰 1000 💎"), 0);
                        setDiamond(null);
                        const delay = Math.floor(Math.random() * (300000 - 60000) + 60000);
                        setTimeout(() => {
                            diamondCollectedRef.current = null;
                            spawnDiamond(userLocation || position);
                        }, delay);
                    }
                }
            }
        });

        return () => cancelAnimationFrame(animId);
    }, [travelers, goldItems, diamond, stores, speedMultiplier, activeStoreMenu, pendingStoreMenu, userLocation, position, towers, blackHoles, targets, isConnected, remotePlayers, localUserId]);


    const toggleHomeMenu = useCallback(() => {
        setShowHomeMenu(prev => !prev);
        setShowCreateSubmenu(false);
    }, []);

    const toggleCreateSubmenu = useCallback(() => {
        setShowCreateSubmenu(prev => !prev);
    }, []);

    const closeMenus = useCallback(() => {
        setShowHomeMenu(false);
        setShowCreateSubmenu(false);
        setActiveStoreMenu(null);
        setPendingStoreMenu(null);
        setActiveTowerMenu(null);
    }, []);

    const onTravelerClick = useCallback((id) => {
        setSelectedTravelerIds([id]);
        setPlacementMode(null);
        setShowHomeMenu(false);
        setShowCreateSubmenu(false);
    }, []);
    const handleClearSelectedRoute = useCallback(() => {
        if (selectedTravelerIds.length === 0) return;
        setTravelers(prev => {
            const vehicle = prev.find(t => selectedTravelerIds.includes(t.id));
            if (vehicle?.pos) addNotification("🗑️ Ruta Limpiada", vehicle.pos);
            return prev.map(t => selectedTravelerIds.includes(t.id) ? { ...t, targetPos: null, waypoints: [] } : t);
        });
    }, [selectedTravelerIds]);

    const handleMoveTravelerToPos = useCallback((targetPos, useOffset = false) => {
        if (selectedTravelerIds.length === 0) return;
        let finalPos = targetPos;
        if (useOffset) {
            const parkAngle = Math.random() * Math.PI * 2;
            const parkRadius = Math.random() * 0.00045;
            finalPos = [targetPos[0] + Math.cos(parkAngle) * parkRadius, targetPos[1] + Math.sin(parkAngle) * parkRadius];
        }
        setTravelers(prev => prev.map(t => selectedTravelerIds.includes(t.id) ? (!t.pos ? { ...t, pos: userLocation || position, targetPos: finalPos } : { ...t, waypoints: [...t.waypoints, finalPos] }) : t));
    }, [selectedTravelerIds, userLocation, position]);

    const onPosClick = useCallback((pos, type) => {
        if (type === 'homeMenu') {
            setShowHomeMenu(prev => !prev);
            return;
        }
        if (type === 'clear') {
            handleClearSelectedRoute();
            return;
        }
        if (type === 'setView' && pos) {
            mapRef.current?.setView(pos, 16);
            return;
        }
        if (type === 'store' && pos) {
            // handle store click logic if needed
            return;
        }
        handleMoveTravelerToPos(pos);
    }, [handleClearSelectedRoute, handleMoveTravelerToPos]);

    const handleBuyAvioneta = useCallback(() => {
        if (goldScore < 75) {
            alert("No tienes suficiente oro (Costo: 💰 75)");
            return;
        }
        const newId = Date.now();
        const startPos = userLocation || position;
        const offsetLat = startPos[0] + (Math.random() - 0.5) * 0.001;
        const offsetLng = startPos[1] + (Math.random() - 0.5) * 0.001;
        setGoldScore(prev => prev - 75);
        addNotification("- 💰 75", [offsetLat, offsetLng]);
        setTravelers(prev => [...prev, {
            id: newId,
            pos: [offsetLat, offsetLng],
            targetPos: null,
            waypoints: [],
            rotation: 0,
            type: 'avioneta',
            hp: 125,
            maxHp: 125
        }]);
        setSelectedTravelerIds([newId]);
        setShowHomeMenu(false);
        setShowCreateSubmenu(false);
    }, [goldScore, userLocation, position]);

    const handleBuyAvion = useCallback(() => {
        if (goldScore < 200) {
            alert("No tienes suficiente oro (Costo: 💰 200)");
            return;
        }
        const newId = Date.now();
        const startPos = userLocation || position;
        const offsetLat = startPos[0] + (Math.random() - 0.5) * 0.001;
        const offsetLng = startPos[1] + (Math.random() - 0.5) * 0.001;
        setGoldScore(prev => prev - 200);
        addNotification("- 💰 200", [offsetLat, offsetLng]);
        setTravelers(prev => [...prev, {
            id: newId,
            pos: [offsetLat, offsetLng],
            targetPos: null,
            waypoints: [],
            rotation: 0,
            type: 'avion',
            hp: 125,
            maxHp: 125
        }]);
        setSelectedTravelerIds([newId]);
        setShowHomeMenu(false);
        setShowCreateSubmenu(false);
    }, [goldScore, userLocation, position]);

    const handleBuyJet = useCallback(() => {
        if (goldScore < 1000) {
            alert("No tienes suficiente oro (Costo: 💰 1000)");
            return;
        }
        const newId = Date.now();
        const startPos = userLocation || position;
        const offsetLat = startPos[0] + (Math.random() - 0.5) * 0.001;
        const offsetLng = startPos[1] + (Math.random() - 0.5) * 0.001;
        setGoldScore(prev => prev - 1000);
        addNotification("- 💰 1000", [offsetLat, offsetLng]);
        setTravelers(prev => [...prev, {
            id: newId,
            pos: [offsetLat, offsetLng],
            targetPos: null,
            waypoints: [],
            rotation: 0,
            type: 'jet',
            hp: 125,
            maxHp: 125,
            fuel: 10000,
            maxFuel: 10000
        }]);
        setSelectedTravelerIds([newId]);
        setShowHomeMenu(false);
        setShowCreateSubmenu(false);
    }, [goldScore, userLocation, position]);

    const handleCallArmy = useCallback(() => {
        const homePos = userLocation || position;
        setTravelers(prev => prev.map(t => {
            const parkAngle = Math.random() * Math.PI * 2;
            const parkRadius = Math.random() * 0.0006;
            const randomizedHomePos = [
                homePos[0] + Math.cos(parkAngle) * parkRadius,
                homePos[1] + Math.sin(parkAngle) * parkRadius
            ];
            return {
                ...t,
                targetPos: randomizedHomePos,
                waypoints: []
            };
        }));
        addNotification("🚩 Regresando a Base", homePos);
        setShowHomeMenu(false);
    }, [userLocation, position]);

    const spawnGoldBatch = (center, progression, silent = false) => {
        if (!center) return 0;
        const waveCount = Math.floor(Math.random() * 10) + 1;
        const newWave = [];
        const minRadius = 0.0045; // ~500m
        const maxRadius = 0.0108; // ~1200m

        for (let i = 0; i < waveCount; i++) {
            const goldAngle = Math.random() * Math.PI * 2;
            const goldRadius = minRadius + Math.random() * (maxRadius - minRadius);
            newWave.push({
                id: Date.now() + i + Math.random(),
                pos: [
                    center[0] + Math.cos(goldAngle) * goldRadius,
                    center[1] + Math.sin(goldAngle) * goldRadius
                ]
            });
        }
        setGoldItems(prev => [...prev, ...newWave]);
        if (!silent) {
            addNotification(`💰 + ${waveCount} `, center);
        }
        return waveCount;
    };

    const spawnDiamond = (center) => {
        if (!center) return;
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.09; // Approx 10km
        const newDiamond = {
            id: Date.now(),
            pos: [
                center[0] + Math.cos(angle) * radius,
                center[1] + Math.sin(angle) * radius
            ]
        };
        setDiamond(newDiamond);
        addNotification("💎 ¡Diamante!", center);
    };

    const handleGenerateStore = useCallback(() => {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.0045 + Math.random() * 0.0045;
        const basePos = userLocation || position;
        const newStore = {
            id: Date.now(),
            pos: [
                basePos[0] + Math.cos(angle) * radius,
                basePos[1] + Math.sin(angle) * radius
            ]
        };
        setStores([newStore]);
        setShowHomeMenu(false);
    }, [userLocation, position]);

    const handleMoveArmyMode = useCallback(() => {
        setPlacementMode('moveArmy');
        setSelectedTravelerIds([]);
        setShowHomeMenu(false);
    }, []);

    const handleSelectMode = useCallback(() => {
        setPlacementMode('select');
        setShowHomeMenu(false);
    }, []);

    const handleBuyBotines = useCallback(() => {
        if (botinesCooldown > 0) return;
        if (goldScore < 50) {
            alert("No tienes suficiente oro (Costo: 💰 50)");
            return;
        }
        setGoldScore(prev => prev - 50);
        spawnGoldBatch(userLocation || position, goldProgression);
        addNotification("- 💰 50", userLocation || position);
        setBotinesCooldown(25);
        setShowHomeMenu(false);
    }, [botinesCooldown, goldScore, userLocation, position, goldProgression]);

    const handleBuyPassiveGenerator = useCallback(() => {
        if (goldScore < 500) {
            alert("No tienes suficiente oro (Costo: 💰 500)");
            return;
        }
        setPlacementMode('generator');
        setShowHomeMenu(false);
    }, [goldScore]);

    const handleBuyTorre = useCallback(() => {
        if (goldScore < 75) {
            alert("No tienes suficiente oro (Costo: 💰 75)");
            return;
        }
        setPlacementMode('tower');
        setShowHomeMenu(false);
    }, [goldScore]);

    const handleBuyBlackHole = useCallback(() => {
        if (goldScore < 5000) {
            alert("No tienes suficiente oro (Costo: 💰 5000)");
            return;
        }
        setPlacementMode('portal');
        setShowHomeMenu(false);
    }, [goldScore]);

    const handleBuyTarget = useCallback(() => {
        if (goldScore < 10) {
            alert("No tienes suficiente oro (Costo: 💰 10)");
            return;
        }
        setPlacementMode('target');
        setShowHomeMenu(false);
    }, [goldScore]);
    const handleCreateAction = useCallback(() => {
        setShowCreateSubmenu(prev => !prev);
    }, []);

    // Passive Generator gold income — 25 gold every 10 seconds per generator
    useEffect(() => {
        if (passiveGenerators.length === 0) return;
        const interval = setInterval(() => {
            passiveGenerators.forEach(gen => {
                addNotification("+ 💰 25", gen.pos);
            });
            const earned = passiveGenerators.length * 25;
            setGoldScore(prev => prev + earned);
        }, 10000);
        return () => clearInterval(interval);
    }, [passiveGenerators]);

    // Tower mode 2 (Minero): +15 gold every 8s per Minero tower
    useEffect(() => {
        const mineroTowers = towers.filter(t => (t.mode || 0) === 2);
        if (mineroTowers.length === 0) return;
        const interval = setInterval(() => {
            mineroTowers.forEach(t => {
                addNotification("+ 💰 15", t.pos);
            });
            const earned = mineroTowers.length * 15;
            setGoldScore(prev => prev + earned);
        }, 8000);
        return () => clearInterval(interval);
    }, [towers]);

    // Tower mode 3 (Hechicero): spawn 1-3 gold coins near each Hechicero tower every 20s
    useEffect(() => {
        const hechiceroTowers = towers.filter(t => (t.mode || 0) === 3);
        if (hechiceroTowers.length === 0) return;
        const interval = setInterval(() => {
            let changed = false;
            setTowers(prev => {
                const updated = prev.map(tower => {
                    if ((tower.mode || 0) !== 3) return tower;
                    if (tower.isBroken || tower.isConstructing || tower.repairUntil) return tower;

                    const count = Math.floor(Math.random() * 3) + 1;
                    const newCoins = Array.from({ length: count }, (_, i) => {
                        const angle = Math.random() * Math.PI * 2;
                        const radius = 0.0005 + Math.random() * 0.001;
                        return {
                            id: Date.now() + i + Math.random(),
                            pos: [tower.pos[0] + Math.cos(angle) * radius, tower.pos[1] + Math.sin(angle) * radius]
                        };
                    });

                    setTimeout(() => {
                        setGoldItems(gPrev => [...gPrev, ...newCoins]);
                        addNotification(`🔮 Conjuró +💰 ${count}`, tower.pos);
                    }, 0);

                    const newGenerations = (tower.generations || 0) + 1;
                    changed = true;
                    if (newGenerations >= 20) {
                        setTimeout(() => addNotification(`💥 Hechicero averiado`, tower.pos), 0);
                        return { ...tower, generations: newGenerations, isBroken: true };
                    }
                    return { ...tower, generations: newGenerations };
                });
                return changed ? updated : prev;
            });
        }, 20000); // Test with e.g. 2000 for fast dev later, then revert
        return () => clearInterval(interval);
    }, [towers]);

    // Construction processing loop
    useEffect(() => {
        const interval = setInterval(() => {
            const now = Date.now();
            let changed = false;
            setTowers(prev => {
                const updated = prev.map(t => {
                    if (t.isConstructing && now >= t.constructionStartTime + t.constructionDuration) {
                        changed = true;
                        if (t.pendingMode !== null) {
                            addNotification(`✅ Reconfigurada → ${TOWER_MODES[t.pendingMode].emoji}`, t.pos);
                            return { ...t, isConstructing: false, mode: t.pendingMode, pendingMode: null, generations: 0, isBroken: false, repairUntil: null };
                        } else {
                            addNotification(`✅ Construida → 🗼`, t.pos);
                            return { ...t, isConstructing: false, generations: 0, isBroken: false, repairUntil: null };
                        }
                    }
                    if (t.repairUntil && now >= t.repairUntil) {
                        changed = true;
                        addNotification(`✅ Reparada → 🔮`, t.pos);
                        return { ...t, isBroken: false, repairUntil: null, generations: 0 };
                    }
                    return t;
                });
                return changed ? updated : prev;
            });
        }, 100);
        return () => clearInterval(interval);
    }, []);

    const handleTowerClick = useCallback((tower) => {
        setActiveTowerMenu(tower);
        setActiveStoreMenu(null);
        setShowHomeMenu(false);
    }, []);

    const handleSelectTowerMode = useCallback((towerId, modeIdx) => {
        const tower = towers.find(t => t.id === towerId);
        addNotification(`🏗️ Reconfigurando(5s)`, tower?.pos);
        setTowers(prev => prev.map(t => t.id !== towerId ? t : { ...t, isConstructing: true, constructionStartTime: Date.now(), constructionDuration: 5000, pendingMode: modeIdx, isBroken: false, repairUntil: null, generations: 0 }));
        setActiveTowerMenu(null);
    }, [towers]);

    const handleRepairTower = useCallback((towerId) => {
        const tower = towers.find(t => t.id === towerId);
        addNotification(`🔧 Reparando(23s)`, tower?.pos);
        setTowers(prev => prev.map(t => t.id !== towerId ? t : { ...t, repairUntil: Date.now() + 23000 }));
        setActiveTowerMenu(null);
    }, [towers]);


    // Sync handlers to ref for stable hotkey listener
    useEffect(() => {
        handlersRef.current = {
            handleMoveArmyMode,
            handleCallArmy,
            handleBuyAvioneta,
            handleBuyAvion,
            handleBuyJet,
            handleBuyBotines,
            handleBuyTorre,
            handleBuyBlackHole,
            handleBuyTarget,
            handleCreateAction,
            handleGenerateStore,
            handleBuyPassiveGenerator
        };
    }, [goldScore, userLocation, position, travelers, showCreateSubmenu, passiveGenerators]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.repeat) return; // Prevent spamming
            const key = e.key.toUpperCase();
            const h = handlersRef.current;
            if (key === 'V') h.handleMoveArmyMode?.();
            if (key === 'H') h.handleCallArmy?.();
            if (key === '1') h.handleBuyAvioneta?.();
            if (key === '2') h.handleBuyAvion?.();
            if (key === '3') h.handleBuyJet?.();
            if (key === 'B') h.handleBuyBotines?.();
            if (key === 'T') h.handleBuyTorre?.();
            if (key === 'P') h.handleBuyBlackHole?.();
            if (key === 'X') h.handleBuyTarget?.();
            if (key === 'C') h.handleCreateAction?.();
            if (key === 'G') h.handleGenerateStore?.();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);


    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            isMinimized={isMinimized}
            onMinimize={onMinimize}
            onStartClick={onStartClick}
            title="World Map"
            icon={<FaMapMarkedAlt color="#4CAF50" />}
            defaultWidth={800}
            defaultHeight={600}
            minWidth={300}
            minHeight={400}
            resizable={true}
            className="map-app-window"
            style={style}
            onMouseDown={onMouseDown}
        >
            <div className="map-view-container">
                <NotificationsOverlay notifications={notifications} />
                <DebugOverlay isConnected={isConnected} remotePlayersCount={Object.keys(remotePlayers).length} lastJoiner={lastJoiner} />
                <ScoreOverlay
                    travelersCount={travelers.length}
                    goldScore={goldScore}
                    upgrades={upgrades}
                    showHomeMenu={showHomeMenu}
                    onToggleHomeMenu={toggleHomeMenu}
                    anyInShopRange={travelers.some(t => t.inShopRange)}
                    onOpenStore={() => {
                        const sel = travelers.find(t => t.inShopRange) || travelers.find(t => selectedTravelerIds.includes(t.id)) || travelers[0];
                        if (!sel || !sel.pos) return;
                        const s = stores.find(st => Math.sqrt(Math.pow(st.pos[0] - sel.pos[0], 2) + Math.pow(st.pos[1] - sel.pos[1], 2)) < 0.0009);
                        if (s) {
                            setActiveStoreMenu({ travelerId: sel.id, storeId: s.id, storePos: s.pos });
                            addNotification("🏪 Abriendo menú de tienda...");
                        } else {
                            addNotification("🚫 Acércate a una tienda para abrir el menú");
                        }
                    }}
                />
                <WorldMenuDropdown
                    show={showHomeMenu}
                    onClose={toggleHomeMenu}
                    onClearRoute={() => setTravelers(prev => prev.map(t => ({ ...t, targetPos: null, waypoints: [] })))}
                    onGoHome={() => {
                        if (mapRef.current && (userLocation || position)) {
                            mapRef.current.flyTo(userLocation || position, 14);
                        }
                    }}
                    onGoPlanet={() => {
                        if (mapRef.current) {
                            mapRef.current.flyTo([20.0, 0.0], 5);
                        }
                    }}
                    onGenerateStore={() => {
                        const center = userLocation || position;
                        const angle = Math.random() * Math.PI * 2;
                        const radius = 0.0045 + Math.random() * 0.0045;
                        const storePos = [center[0] + Math.cos(angle) * radius, center[1] + Math.sin(angle) * radius];
                        setStores(prev => [...prev, { id: Date.now(), pos: storePos }]);
                        addNotification('🏪 ¡Tienda generada!', storePos);
                    }}
                />
                {/* Fuel Gauge HUD */}
                {travelers.length > 0 && (() => {
                    const t = travelers.find(x => selectedTravelerIds.includes(x.id)) || travelers[0];
                    const fuel = t.fuel !== undefined ? t.fuel : 10000;
                    const maxFuel = t.maxFuel || 10000;
                    const pct = Math.max(0, Math.min(100, (fuel / maxFuel) * 100));
                    const fc = pct > 50 ? '#22c55e' : pct > 20 ? '#f59e0b' : '#ef4444';
                    return (
                        <div style={{
                            position: 'absolute', top: '48px', right: '10px',
                            background: 'rgba(0,0,0,0.7)', borderRadius: '8px',
                            padding: '6px 10px', zIndex: 4000, minWidth: '130px',
                            backdropFilter: 'blur(6px)', border: `1px solid ${fc}40`
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                                <span style={{ fontSize: '14px' }}>⛽</span>
                                <span style={{ color: fc, fontSize: '11px', fontWeight: 'bold', fontFamily: 'monospace' }}>
                                    {Math.floor(fuel).toLocaleString()} m
                                </span>
                            </div>
                            <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.15)', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{ width: `${pct}%`, height: '100%', background: fc, borderRadius: '3px', transition: 'width 0.5s, background 0.5s' }} />
                            </div>
                        </div>
                    );
                })()}
                {/* Placement Mode Indicator */}
                {placementMode && (
                    <div style={{
                        position: 'absolute',
                        top: '80px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        backgroundColor: 'rgba(255, 152, 0, 0.9)',
                        color: 'white',
                        padding: '10px 20px',
                        borderRadius: '30px',
                        zIndex: 4000,
                        fontWeight: 'bold',
                        boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '15px',
                        pointerEvents: 'auto'
                    }}>
                        <span>{placementMode === 'tower' ? 'SITUAR TORRE 🗼' : placementMode === 'target' ? 'SITUAR DIANA 🎯' : placementMode === 'generator' ? 'SITUAR GENERADOR 🏦' : 'MOVER EJÉRCITO 🚩'}</span>
                        <button
                            onClick={() => setPlacementMode(null)}
                            style={{
                                background: 'white',
                                color: '#ff9800',
                                border: 'none',
                                padding: '4px 12px',
                                borderRadius: '15px',
                                cursor: 'pointer',
                                fontSize: '12px'
                            }}
                        >
                            CANCELAR
                        </button>
                    </div>
                )
                }

                {/* Contextual notifications are now only inside the MapContainer */}


                {/* Active Upgrades List */}
                <div style={{ position: 'absolute', top: 74, left: 20, zIndex: 1000, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {upgrades.filter(u => u.status !== 'expired').map(u => (
                        <div key={u.id} style={{
                            backgroundColor: 'white',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            border: `2px solid ${u.status === 'active' ? '#4CAF50' : '#ff9800'} `,
                            fontSize: '12px',
                            fontWeight: 'bold',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                        }}>
                            {u.type === 'speed' ? '⚡ Velocidad' : '⭐ Mejora'}
                            <span style={{ color: u.status === 'active' ? '#4CAF50' : '#ff9800' }}>
                                {u.status === 'active' ? 'ACTIVA' : 'PENDIENTE'}
                            </span>
                        </div>
                    ))}
                </div>

                <BottomCommandCard
                    handleGenerateStore={handleGenerateStore} setShowCreateSubmenu={setShowCreateSubmenu} showCreateSubmenu={showCreateSubmenu}
                    handleBuyAvioneta={handleBuyAvioneta} handleBuyAvion={handleBuyAvion} handleBuyJet={handleBuyJet} handleBuyBotines={handleBuyBotines} botinesCooldown={botinesCooldown}
                    handleBuyTorre={handleBuyTorre} handleBuyBlackHole={handleBuyBlackHole} handleBuyTarget={handleBuyTarget} handleBuyPassiveGenerator={handleBuyPassiveGenerator}
                    handleCreateAction={handleCreateAction} handleMoveArmyMode={handleMoveArmyMode} placementMode={placementMode} handleCallArmy={handleCallArmy} goldScore={goldScore}
                    travelers={travelers}
                    onOpenStore={() => {
                        const sel = travelers.find(t => t.inShopRange) || travelers.find(t => selectedTravelerIds.includes(t.id)) || travelers[0];
                        if (!sel || !sel.pos) return;
                        const s = stores.find(st => Math.sqrt(Math.pow(st.pos[0] - sel.pos[0], 2) + Math.pow(st.pos[1] - sel.pos[1], 2)) < 0.0009);
                        if (s) {
                            setActiveStoreMenu({ travelerId: sel.id, storeId: s.id, storePos: s.pos });
                            addNotification("🏪 Abriendo menú de tienda...");
                        } else {
                            addNotification("🚫 Acércate a una tienda para abrir el menú");
                        }
                    }}
                />

                <StoreMenuOverlay
                    activeStoreMenu={activeStoreMenu}
                    currentSpeedCost={50 + (upgrades.filter(u => u.type === 'speed').length * 20)}
                    goldScore={goldScore}
                    setGoldScore={setGoldScore}
                    addNotification={addNotification}
                    setUpgrades={setUpgrades}
                    setTravelers={setTravelers}
                    onClose={() => setActiveStoreMenu(null)}
                    upgrades={upgrades}
                />

                <TowerMenuOverlay
                    activeTowerMenu={activeTowerMenu}
                    goldScore={goldScore}
                    onSelectTowerMode={handleSelectTowerMode}
                    onRepairTower={handleRepairTower}
                    onClose={() => setActiveTowerMenu(null)}
                />

                <button
                    className={`locate-btn ${isLocating ? 'locating' : ''}`}
                    onClick={handleLocate}
                    title="Locate Me"
                >
                    <FaLocationArrow size={20} color={userLocation ? '#0078d4' : '#333'} />
                </button>

                <MapContainer
                    center={position}
                    zoom={3}
                    style={{ height: 'calc(100% - 100px)', width: '100%' }}
                    dragging={true}
                    touchZoom={true}
                    doubleClickZoom={true}
                    scrollWheelZoom={true}
                    boxZoom={true}
                    ref={mapRef}
                    zoomControl={false}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapEvents
                        setShowHomeMenu={setShowHomeMenu}
                        setShowCreateSubmenu={setShowCreateSubmenu}
                        setActiveStoreMenu={setActiveStoreMenu}
                        setActiveTowerMenu={setActiveTowerMenu}
                        placementMode={placementMode}
                        setGoldScore={setGoldScore}
                        addNotification={addNotification}
                        setTowers={setTowers}
                        setPlacementMode={setPlacementMode}
                        setPassiveGenerators={setPassiveGenerators}
                        setTravelers={setTravelers}
                        userLocation={userLocation}
                        setUserLocation={setUserLocation}
                        position={position}
                        selectedTravelerIds={selectedTravelerIds}
                        setSelectedTravelerIds={setSelectedTravelerIds}
                        pendingPortal={pendingPortal}
                        setPendingPortal={setPendingPortal}
                        setBlackHoles={setBlackHoles}
                        setTargets={setTargets}
                        selectionBox={selectionBox}
                        setSelectionBox={setSelectionBox}
                        travelers={travelers}
                    />
                    <MapMarkersLayer
                        travelers={travelers} remotePlayers={remotePlayers} stores={stores} goldItems={goldItems} targets={targets} towers={towers} passiveGenerators={passiveGenerators}
                        diamond={diamond} blackHoles={blackHoles} pendingPortal={pendingPortal} selectedTravelerIds={selectedTravelerIds} userLocation={userLocation} position={position} upgrades={upgrades}
                        onTravelerClick={onTravelerClick} onPosClick={onPosClick} onTowerClick={handleTowerClick}
                        goldScore={goldScore} setGoldScore={setGoldScore} setUpgrades={setUpgrades} addNotification={addNotification} onSelectTowerMode={handleSelectTowerMode} onRepairTower={handleRepairTower}
                        activeStoreMenu={activeStoreMenu} setActiveStoreMenu={setActiveStoreMenu}
                        activeLasers={activeLasers}
                        explosions={explosions}
                        localUserId={localUserId}
                        planet={planet}
                        setTravelers={setTravelers}
                    />
                    {selectionBox && <Rectangle bounds={selectionBox} pathOptions={{ color: '#4CAF50', weight: 1, fillOpacity: 0.2, dashArray: '5, 5' }} />}
                </MapContainer>

                {/* ====== GAME OVER OVERLAY ====== */}
                {gameOver && (
                    <div style={{
                        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                        background: 'linear-gradient(135deg, rgba(0,0,0,0.92) 0%, rgba(30,10,10,0.97) 100%)',
                        zIndex: 9999, display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: '24px',
                        animation: 'fadeIn 0.5s ease'
                    }}>
                        <div style={{ fontSize: '80px', animation: 'bounce 1s infinite' }}>💥🌍💥</div>
                        <div style={{ fontSize: '36px', fontWeight: 'bold', color: '#ff4444', textShadow: '0 0 20px #ff0000', fontFamily: 'monospace' }}>
                            PLANETA DESTRUIDO
                        </div>
                        <div style={{ fontSize: '18px', color: '#ffaa00', textAlign: 'center', maxWidth: '400px' }}>
                            <strong style={{ color: '#fff' }}>{typeof gameOver === 'string' ? gameOver : 'Un piloto'}</strong> destruyó tu planeta.
                            <br /><span style={{ color: '#aaa', fontSize: '14px' }}>Solo tú has perdido. Los demás siguen jugando.</span>
                        </div>
                        <div style={{ display: 'flex', gap: '16px', marginTop: '8px' }}>
                            <button
                                onClick={() => {
                                    const newPos = userLocation || position || PLANET_POS;
                                    // Trigger global reset with current position
                                    sendPlanetReset(newPos);
                                }}
                                style={{
                                    padding: '14px 36px', fontSize: '18px', fontWeight: 'bold',
                                    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                    color: 'white', border: 'none', borderRadius: '12px',
                                    cursor: 'pointer', boxShadow: '0 4px 20px rgba(34,197,94,0.5)',
                                    transition: 'transform 0.1s', letterSpacing: '1px'
                                }}
                                onMouseOver={e => e.currentTarget.style.transform = 'scale(1.05)'}
                                onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                            >
                                🚀 JUGAR DE NUEVO
                            </button>
                        </div>
                        <div style={{ color: '#555', fontSize: '12px', marginTop: '4px' }}>Reiniciarás tu progreso local. Tu base volverá a aparecer.</div>
                    </div>
                )}

            </div>
        </Window>
    );
};

export default MapApp;
