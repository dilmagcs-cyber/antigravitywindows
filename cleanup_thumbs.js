import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const THUMBNAILS_DIR = path.join(__dirname, '.thumbnails');

const safeGetRelativePath = (fullPath) => {
    const normFull = path.resolve(fullPath).toLowerCase().replace(/\\/g, '/');
    const normBase = path.resolve(UPLOADS_DIR).toLowerCase().replace(/\\/g, '/');

    let relative = normFull;
    if (normFull.startsWith(normBase)) {
        relative = normFull.substring(normBase.length);
    }
    return relative.replace(/^\//, '');
};

const getThumbName = (relativePath) => {
    return crypto.createHash('md5').update(relativePath).digest('hex') + '.webp';
};

// Map thumbnails to their supposed source (this is hard because hash is one-way)
// So we'll do the inverse: generate all possible thumbnail names for existing files
// and delete anything in .thumbnails that isn't in that list.

const getAllFiles = (dir, fileList = []) => {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            getAllFiles(filePath, fileList);
        } else {
            fileList.push(filePath);
        }
    });
    return fileList;
};

const existingFiles = getAllFiles(UPLOADS_DIR);
const validThumbNames = new Set(existingFiles.map(f => getThumbName(safeGetRelativePath(f))));

const thumbnails = fs.readdirSync(THUMBNAILS_DIR);
let deletedCount = 0;

thumbnails.forEach(thumb => {
    if (!validThumbNames.has(thumb)) {
        console.log(`Deleting lost thumbnail: ${thumb}`);
        fs.unlinkSync(path.join(THUMBNAILS_DIR, thumb));
        deletedCount++;
    }
});

console.log(`Cleanup complete. Deleted ${deletedCount} lost thumbnails.`);
