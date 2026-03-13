import express from 'express';
import multer from 'multer';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import os from 'os';
import { watch } from 'fs';
import sharp from 'sharp';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*", // Allow all origins for external access
        methods: ["GET", "POST"],
        credentials: true
    }
});

const PORT = 3002;

app.use(cors());
app.use(express.json());

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, 'uploads');
console.log('UPLOADS_DIR:', UPLOADS_DIR);

if (!fs.existsSync(UPLOADS_DIR)) {
    console.log('Creating uploads directory...');
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Ensure standard subdirectories exist
const standardFolders = ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos', 'Camara'];
standardFolders.forEach(folder => {
    const folderPath = path.join(UPLOADS_DIR, folder);
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
    }
});

// Ensure chats directory exists
const CHATS_DIR = path.join(__dirname, 'chats');
if (!fs.existsSync(CHATS_DIR)) {
    fs.mkdirSync(CHATS_DIR, { recursive: true });
}

// Ensure thumbnails directory exists
const THUMBNAILS_DIR = path.join(__dirname, '.thumbnails');
if (!fs.existsSync(THUMBNAILS_DIR)) {
    fs.mkdirSync(THUMBNAILS_DIR, { recursive: true });
}

// Serve uploaded files statically
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer storage configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            const subPath = req.query.path || '';
            const targetDir = resolvePath(subPath);
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }
            cb(null, targetDir);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => {
        // Multer handles filenames as Latin-1 by default, we need to convert to UTF-8
        const utf8Name = Buffer.from(file.originalname, 'latin1').toString('utf8');
        cb(null, utf8Name);
    }
});

const upload = multer({ storage });

// Helper to safely resolve paths
const resolvePath = (subPath) => {
    const targetPath = path.resolve(UPLOADS_DIR, subPath || '');

    // On Windows, paths are case-insensitive, so we normalize both to lowercase for the check
    const normalizedTarget = path.normalize(targetPath).toLowerCase();
    const normalizedBase = path.normalize(UPLOADS_DIR).toLowerCase();

    if (!normalizedTarget.startsWith(normalizedBase)) {
        throw new Error('Invalid path');
    }
    return targetPath;
};

// Helper to generate thumbnail
const generateThumbnail = async (imagePath, thumbnailPath) => {
    try {
        console.log(`[Thumbnail] Generating: ${imagePath} -> ${thumbnailPath}`);
        if (!fs.existsSync(imagePath)) {
            console.error(`[Thumbnail] Source image missing: ${imagePath}`);
            return false;
        }
        await sharp(imagePath)
            .resize(200, 200, {
                fit: 'cover',
                position: 'center'
            })
            .webp({ quality: 80 })
            .toFile(thumbnailPath);
        console.log(`[Thumbnail] Success: ${thumbnailPath}`);
        return true;
    } catch (err) {
        console.error('[Thumbnail] Sharp error:', err);
        return false;
    }
};

// Helper to get a consistent relative path for hashing
const safeGetRelativePath = (fullPath) => {
    const normFull = path.resolve(fullPath).toLowerCase().replace(/\\/g, '/');
    const normBase = path.resolve(UPLOADS_DIR).toLowerCase().replace(/\\/g, '/');

    let relative = normFull;
    if (normFull.startsWith(normBase)) {
        relative = normFull.substring(normBase.length);
    }
    // Ensure no leading slash
    return relative.replace(/^\//, '');
};

const getThumbName = (fullPath) => {
    const relative = safeGetRelativePath(fullPath);
    console.log(`[Hash] Path: "${fullPath}" -> Relative: "${relative}"`);
    return crypto.createHash('md5').update(relative).digest('hex') + '.webp';
};

const isImageFile = (filename) => {
    const ext = path.extname(filename).toLowerCase();
    return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext);
};

// Helper to fix double-encoded UTF-8 (common with Latin-1/UTF-8 mixups)
const smartDecode = (str) => {
    try {
        const decoded = decodeURIComponent(str);
        // Detect if it looks like distorted UTF-8 (e.g., Ã­ instead of í)
        // We try to decode it as if it were a Latin-1 string that should be UTF-8
        const buffer = Buffer.from(decoded, 'latin1');
        const utf8 = buffer.toString('utf8');

        // Simple heuristic: if the utf8 version is shorter and has common non-ascii chars, it might be the fix
        if (utf8 !== decoded && /[\u00C0-\u00FF]/.test(utf8)) {
            return utf8;
        }
        return decoded;
    } catch (e) {
        return str;
    }
};

// GET: List files (supports subdirectories)
app.get('/api/files', (req, res) => {
    const subPath = req.query.path || '';
    console.log(`GET /api/files request for path: "${subPath}"`);

    try {
        const targetDir = resolvePath(subPath);
        console.log(`Resolved target directory: ${targetDir}`);

        if (!fs.existsSync(targetDir)) {
            console.warn(`Directory not found: ${targetDir}`);
            return res.status(404).json({ error: 'Directory not found' });
        }

        fs.readdir(targetDir, (err, files) => {
            if (err) {
                console.error(`Error reading directory ${targetDir}:`, err);
                return res.status(500).json({ error: 'Failed to list files', details: err.message });
            }

            console.log(`Found ${files.length} items in ${targetDir}`);

            try {
                const fileList = files.map(file => {
                    try {
                        const filePath = path.join(targetDir, file);
                        const stats = fs.statSync(filePath);
                        return {
                            name: file,
                            type: stats.isDirectory() ? 'folder' : 'file',
                            size: stats.size,
                            date: stats.mtime,
                            // Ensure path is relative and uses forward slashes
                            path: path.join(subPath, file).replace(/\\/g, '/'),
                            hasThumbnail: !stats.isDirectory() && isImageFile(file)
                        };
                    } catch (statErr) {
                        console.error(`Error stating file ${file}:`, statErr);
                        return null;
                    }
                }).filter(item => item !== null);

                res.json(fileList);
            } catch (mapErr) {
                console.error('Error processing file list:', mapErr);
                res.status(500).json({ error: 'Error processing file list', details: mapErr.message });
            }
        });
    } catch (e) {
        console.error('Error in /api/files:', e);
        res.status(400).json({ error: e.message });
    }
});

// GET: Search files recursively
app.get('/api/search', (req, res) => {
    const query = (req.query.q || '').toLowerCase();

    if (!query) {
        return res.json([]);
    }

    try {
        const results = [];

        const searchRecursive = (dir) => {
            const files = fs.readdirSync(dir);
            for (const file of files) {
                try {
                    const filePath = path.join(dir, file);
                    const stats = fs.statSync(filePath);

                    if (stats.isDirectory()) {
                        searchRecursive(filePath);
                    } else {
                        if (file.toLowerCase().includes(query)) {
                            // Path relative to UPLOADS_DIR
                            const relativePath = filePath.substring(UPLOADS_DIR.length).replace(/\\/g, '/').replace(/^\//, '');
                            results.push({
                                name: file,
                                type: 'file',
                                size: stats.size,
                                date: stats.mtime,
                                path: relativePath,
                                hasThumbnail: isImageFile(file)
                            });
                        }
                    }
                } catch (e) {
                    // Ignore unreadable files
                }
            }
        };

        searchRecursive(UPLOADS_DIR);
        res.json(results);
    } catch (e) {
        console.error('Search error:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST: Create Directory
app.post('/api/mkdir', (req, res) => {
    const { path: requestPath, name } = req.body;
    console.log('POST /api/mkdir request:', { requestPath, name });
    try {
        const targetDir = resolvePath(path.join(requestPath || '', name));
        if (fs.existsSync(targetDir)) {
            return res.status(400).json({ error: 'Directory already exists' });
        }
        fs.mkdirSync(targetDir, { recursive: true });
        console.log('Directory created:', targetDir);

        // Notify all connected clients about directory change
        const affectedPath = requestPath || '';
        io.emit('directory_changed', {
            type: 'directory_created',
            path: affectedPath,
            item: {
                name,
                type: 'folder',
                path: path.join(affectedPath, name).replace(/\\/g, '/')
            }
        });

        res.json({ message: 'Directory created' });
    } catch (e) {
        console.error('mkdir error:', e);
        const status = e.message === 'Invalid path' ? 400 : 500;
        res.status(status).json({ error: e.message });
    }
});

// POST: Save Text File
app.post('/api/save-text', (req, res) => {
    const { path: requestPath, name, content } = req.body;
    console.log('POST /api/save-text request:', { requestPath, name });
    try {
        const targetPath = resolvePath(path.join(requestPath || '', name));
        const targetDir = path.dirname(targetPath);

        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        fs.writeFileSync(targetPath, content, 'utf8');
        console.log('Text file saved:', targetPath);

        const stats = fs.statSync(targetPath);

        // Notify all connected clients
        io.emit('directory_changed', {
            type: 'file_uploaded', // Reuse existing type for UI consistency
            path: requestPath || '',
            item: {
                name,
                type: 'file',
                size: stats.size,
                date: stats.mtime,
                path: path.join(requestPath || '', name).replace(/\\/g, '/')
            }
        });

        res.json({ message: 'File saved successfully' });
    } catch (e) {
        console.error('save-text error:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST: Move File/Folder
app.post('/api/move', (req, res) => {
    const { source, destination } = req.body;
    try {
        const srcPath = resolvePath(source);
        const destPath = resolvePath(destination);

        // Prevent moving into itself
        if (destPath.startsWith(srcPath) && destPath !== srcPath) {
            return res.status(400).json({ error: 'Cannot move directory into itself' });
        }

        fs.renameSync(srcPath, destPath);

        // Notify all connected clients about file/folder move
        const sourceDir = path.dirname(source);
        const destDir = path.dirname(destination);

        io.emit('directory_changed', {
            type: 'item_moved',
            sourcePath: sourceDir,
            destinationPath: destDir,
            item: {
                name: path.basename(destination),
                type: fs.statSync(destPath).isDirectory() ? 'folder' : 'file',
                path: destination.replace(/\\/g, '/')
            }
        });

        res.json({ message: 'Moved successfully' });
    } catch (e) {
        console.error('Move error:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST: Copy File/Folder
app.post('/api/copy', (req, res) => {
    const { source, destination } = req.body;
    try {
        const srcPath = resolvePath(source);
        const destPath = resolvePath(destination);

        if (fs.existsSync(destPath)) {
            return res.status(400).json({ error: 'Destination already exists' });
        }

        fs.cpSync(srcPath, destPath, { recursive: true });

        // Notify all connected clients about file/folder copy
        const destDir = path.dirname(destination);

        io.emit('directory_changed', {
            type: 'item_copied',
            path: destDir,
            item: {
                name: path.basename(destination),
                type: fs.statSync(destPath).isDirectory() ? 'folder' : 'file',
                path: destination.replace(/\\/g, '/')
            }
        });

        res.json({ message: 'Copied successfully' });
    } catch (e) {
        console.error('Copy error:', e);
        res.status(500).json({ error: e.message });
    }
});

// DELETE: Remove File/Folder
app.delete('/api/delete', (req, res) => {
    const { path: itemPath } = req.body;
    console.log('DELETE /api/delete request for:', itemPath);
    try {
        const targetPath = resolvePath(itemPath);

        if (!fs.existsSync(targetPath)) {
            return res.status(404).json({ error: 'File or folder not found' });
        }

        const stats = fs.statSync(targetPath);
        const itemType = stats.isDirectory() ? 'folder' : 'file';
        const itemName = path.basename(itemPath);
        const parentDir = path.dirname(itemPath);

        if (stats.isDirectory()) {
            fs.rmSync(targetPath, { recursive: true, force: true });
            console.log('Directory deleted:', targetPath);
        } else {
            fs.unlinkSync(targetPath);
            console.log('File deleted:', targetPath);
        }

        // Notify all connected clients about file/folder deletion
        io.emit('directory_changed', {
            type: 'item_deleted',
            path: parentDir,
            item: {
                name: itemName,
                type: itemType,
                path: itemPath.replace(/\\/g, '/')
            }
        });

        res.json({ message: 'Deleted successfully' });
    } catch (e) {
        console.error('Delete error:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST: Upload file
app.post('/api/upload', (req, res, next) => {
    const subPath = req.query.path || '';

    upload.single('file')(req, res, async (err) => {
        if (err) {
            console.error('Multer error:', err);
            return res.status(500).json({ error: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const filePath = req.file.path;
        const filename = req.file.originalname;
        const isImage = isImageFile(filename);

        // Background thumbnail generation
        if (isImage) {
            const thumbName = getThumbName(filePath);
            const thumbPath = path.resolve(THUMBNAILS_DIR, thumbName);

            console.log(`[Upload] Image detected: "${filename}" | Hash: "${thumbName}"`);

            // Check if thumb already exists before calling sharp
            fs.access(thumbPath, fs.constants.F_OK, (accessErr) => {
                if (accessErr) {
                    generateThumbnail(filePath, thumbPath);
                }
            });
        }

        try {
            const stats = await fs.promises.stat(filePath);

            // Notify all connected clients
            io.emit('directory_changed', {
                type: 'file_uploaded',
                path: subPath,
                item: {
                    name: filename,
                    type: 'file',
                    size: stats.size,
                    date: stats.mtime,
                    path: path.join(subPath, filename).replace(/\\/g, '/'),
                    hasThumbnail: isImage
                }
            });

            res.json({ message: 'File uploaded successfully', file: req.file });
        } catch (e) {
            console.error('Upload post-processing error:', e);
            res.status(500).json({ error: 'Error processing uploaded file' });
        }
    });
});

// GET: Serve thumbnail
app.get('/api/thumbnail', async (req, res) => {
    let subPath = req.query.path || '';
    try {
        const decodedPath = smartDecode(subPath);
        const normalizedSubPath = decodedPath.replace(/\\/g, '/');
        const fullPath = resolvePath(normalizedSubPath);

        console.log(`[Thumbnail] Request: "${subPath}" | Normalized: "${normalizedSubPath}" | Full: "${fullPath}"`);

        if (!fs.existsSync(fullPath)) {
            console.error(`[Thumbnail] Source file not found: ${fullPath}`);
            return res.status(404).send('Source file not found');
        }

        return handleThumbnailRequest(fullPath, res);
    } catch (e) {
        console.error(`[Thumbnail] Route error for ${subPath}:`, e.message);
        res.status(400).send(e.message);
    }
});

const handleThumbnailRequest = async (fullPath, res) => {
    try {
        const stats = fs.statSync(fullPath);
        if (stats.isDirectory()) return res.status(404).send('Directory');
        if (!isImageFile(fullPath)) return res.status(400).send('Not image');

        const thumbName = getThumbName(fullPath);
        const thumbPath = path.resolve(THUMBNAILS_DIR, thumbName);

        console.log(`[Thumbnail] Serving: "${fullPath}" -> Cache: ${thumbName} (Exists: ${fs.existsSync(thumbPath)})`);

        if (fs.existsSync(thumbPath)) {
            res.setHeader('Content-Type', 'image/webp');
            return fs.createReadStream(thumbPath).pipe(res);
        }

        const success = await generateThumbnail(fullPath, thumbPath);
        if (success && fs.existsSync(thumbPath)) {
            res.setHeader('Content-Type', 'image/webp');
            return fs.createReadStream(thumbPath).pipe(res);
        }

        res.status(500).send('Generation failed');
    } catch (e) {
        console.error(`[Thumbnail] Handler error:`, e.message);
        res.status(500).send(e.message);
    }
};

// Socket.IO Logic
const users = {}; // Store connected users: { socketId: { userId, name } }

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Send current user list to the new connection immediately
    socket.emit('user_list', Object.values(users));

    socket.on('get_user_list', () => {
        // Send current user list to requesting client
        socket.emit('user_list', Object.values(users));
    });

    socket.on('register', (data, callback) => {
        // data can be a string (name) or an object { name, userId }
        const name = typeof data === 'string' ? data : data.name;
        const requestedUserId = typeof data === 'object' ? data.userId : null;

        // Check if user is already registered with this socket
        if (users[socket.id]) {
            callback(users[socket.id]);
            return;
        }

        // Stability: Check if a user with this name already exists in the connected list
        // and if so, potentially reuse their ID if the client requested it
        const userId = requestedUserId || uuidv4();
        console.log(`User registered: ${name} (${userId})`);

        users[socket.id] = { userId, name };
        io.emit('user_list', Object.values(users));
        callback({ userId, name });
    });

    socket.on('join_room', (room, callback) => {
        socket.join(room);
        console.log(`User ${socket.id} joined room: ${room}`);

        // Load history for this room
        const chatFile = path.join(CHATS_DIR, `${room}.json`);
        let history = [];
        if (fs.existsSync(chatFile)) {
            try {
                const fileContent = fs.readFileSync(chatFile, 'utf8');
                history = JSON.parse(fileContent);
            } catch (e) {
                console.error("Error reading chat history:", e);
            }
        }
        callback(history);
    });

    socket.on('send_message', (data) => {
        // data: { senderId, senderName, message, room, timestamp }
        const { room } = data;
        const chatFile = path.join(CHATS_DIR, `${room}.json`);

        let chatHistory = [];
        if (fs.existsSync(chatFile)) {
            try {
                const fileContent = fs.readFileSync(chatFile, 'utf8');
                chatHistory = JSON.parse(fileContent);
            } catch (e) {
                console.error("Error reading chat history:", e);
            }
        }

        const newMessage = {
            id: uuidv4(),
            ...data,
            timestamp: new Date().toISOString()
        };

        chatHistory.push(newMessage);

        fs.writeFileSync(chatFile, JSON.stringify(chatHistory, null, 2));

        io.to(room).emit('receive_message', newMessage);
    });

    // --- Map Synchronization ---
    socket.on('join_map', () => {
        socket.join('global_map');
        console.log(`User ${socket.id} joined global_map`);
    });

    socket.on('map_sync', (data) => {
        // console.log(`[MapSync] From ${data.username} (${data.userId})`);
        socket.to('global_map').emit('map_sync', data);
    });

    socket.on('map_combat_shoot', (data) => {
        socket.to('global_map').emit('map_combat_shoot', data);
    });

    socket.on('map_combat_hit', (data) => {
        socket.to('global_map').emit('map_combat_hit', data);
    });

    // Broadcast plane destruction — removes plane from all clients immediately
    socket.on('map_combat_destroy', (data) => {
        socket.to('global_map').emit('map_combat_destroy', data);
    });

    // --- Planet Defense Events ---
    // Broadcast planet damage to all clients (sync HP bar)
    socket.on('planet_damage', (data) => {
        socket.to('global_map').emit('planet_damage', data);
    });

    // Broadcast planet destroyed — triggers game-over on all clients
    socket.on('planet_destroyed', (data) => {
        io.to('global_map').emit('planet_destroyed', data); // broadcast to ALL including sender
    });

    // Broadcast planet reset — restores planet and clears game-over on all clients
    socket.on('planet_reset', (data) => {
        io.to('global_map').emit('planet_reset', data);
    });

    // --- WebRTC Signalling for Audio Calls ---

    socket.on('call_user', (data) => {
        if (!users[socket.id]) return; // Guard against unregistered users
        // data: { toUserId, fromName, fromId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('incoming_call', {
                fromName: users[socket.id].name,
                fromId: users[socket.id].userId
            });
            console.log(`Call request from ${users[socket.id].name} to ${data.toUserId}`);
        }
    });

    socket.on('request_partner_video', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('request_partner_video', {
                fromId: users[socket.id].userId,
                fromName: users[socket.id].name
            });
            console.log(`Video request from ${users[socket.id].name} to ${data.toUserId}`);
        }
    });

    socket.on('video_ready', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('video_ready', {
                fromId: users[socket.id].userId
            });
            console.log(`Video ready signal from ${users[socket.id].name} to ${data.toUserId}`);
        }
    });

    socket.on('accept_call', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('call_accepted', {
                fromId: users[socket.id].userId
            });
        }
    });

    socket.on('reject_call', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('call_rejected', {
                fromId: users[socket.id].userId
            });
        }
    });

    socket.on('webrtc_signal', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId, signal }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('webrtc_signal', {
                fromId: users[socket.id].userId,
                signal: data.signal
            });
        }
    });

    socket.on('audio_data', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId, buffer }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('audio_data', {
                fromId: users[socket.id].userId,
                buffer: data.buffer
            });
        }
    });

    socket.on('video_data', (data) => {
        if (!users[socket.id]) return;
        // data: { toUserId, image }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            console.log(`[Relay] Video from ${users[socket.id].name} (${socket.id}) to ${data.toUserId} (${targetSocketId}). Size: ${data.image?.length || 0}`);
            io.to(targetSocketId).emit('video_data', {
                fromId: users[socket.id].userId,
                image: data.image
            });
        } else {
            console.warn(`[Relay] Target user ${data.toUserId} not found for video relay`);
        }
    });

    socket.on('hang_up', (data) => {
        // data: { toUserId }
        const targetSocketId = Object.keys(users).find(key => users[key].userId === data.toUserId);
        if (targetSocketId) {
            io.to(targetSocketId).emit('call_ended');
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        if (users[socket.id]) {
            delete users[socket.id];
            // Broadcast updated user list
            io.emit('user_list', Object.values(users));
        }
    });
});

// File System Watcher for real-time updates
const watchers = new Map(); // Store watchers for different directories

const setupDirectoryWatcher = (dirPath, relativePath = '') => {
    if (watchers.has(dirPath)) return; // Already watching this directory

    try {
        const watcher = watch(dirPath, { recursive: true }, (eventType, filename) => {
            if (!filename) return; // Skip if filename is null

            const fullPath = path.join(dirPath, filename);
            const relativeFilePath = path.join(relativePath, filename).replace(/\\/g, '/');

            // Small delay to ensure file operations complete
            setTimeout(() => {
                try {
                    if (!fs.existsSync(fullPath)) {
                        // File was deleted
                        const parentDir = path.dirname(relativeFilePath).replace(/\\/g, '/');
                        io.emit('directory_changed', {
                            type: 'item_deleted',
                            path: parentDir,
                            item: {
                                name: path.basename(filename),
                                type: 'file',
                                path: relativeFilePath
                            }
                        });
                    } else {
                        // File was added or modified
                        const stats = fs.statSync(fullPath);
                        const isDirectory = stats.isDirectory();
                        const itemPath = relativeFilePath.replace(/\\/g, '/');
                        const parentDir = path.dirname(itemPath).replace(/\\/g, '/') || '';

                        io.emit('directory_changed', {
                            type: isDirectory ? 'directory_created' : 'file_modified',
                            path: parentDir,
                            item: {
                                name: path.basename(filename),
                                type: isDirectory ? 'folder' : 'file',
                                size: isDirectory ? 0 : stats.size,
                                date: stats.mtime,
                                path: itemPath
                            }
                        });
                    }
                } catch (error) {
                    console.error('Error in file system watcher:', error);
                }
            }, 100);
        });

        watchers.set(dirPath, watcher);
        console.log(`Watching directory: ${dirPath}`);

        watcher.on('error', (error) => {
            console.error(`Watcher error for ${dirPath}:`, error);
        });

    } catch (error) {
        console.error(`Failed to setup watcher for ${dirPath}:`, error);
    }
};

// Setup watchers for all standard directories
console.log('Setting up file system watchers...');
setupDirectoryWatcher(UPLOADS_DIR);

// Setup watchers for subdirectories
standardFolders.forEach(folder => {
    const folderPath = path.join(UPLOADS_DIR, folder);
    setupDirectoryWatcher(folderPath, folder);
});

httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on:`);
    console.log(`  Local:   http://localhost:${PORT}`);
    console.log(`  Network: http://0.0.0.0:${PORT}`);
    console.log(`  Access from other computers:`);

    // Get local IP addresses
    const nets = os.networkInterfaces();

    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            // Skip over non-IPv4 and internal addresses
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`    http://${net.address}:${PORT}`);
            }
        }
    }
});
