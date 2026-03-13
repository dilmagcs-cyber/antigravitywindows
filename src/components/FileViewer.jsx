import Window from './Window';
import { FaFile } from 'react-icons/fa';
import './FileViewer.css';

const FileViewer = ({ isOpen, onClose, fileUrl, fileName, onStartClick }) => {
    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            title={fileName || "File Viewer"}
            icon={<FaFile color="#2196F3" />}
            defaultWidth={800}
            defaultHeight={600}
            resizable={true}
            className="file-viewer-window"
            isMinimized={false}
            onMinimize={() => { }}
            onStartClick={onStartClick}
        >
            <div className="viewer-content" style={{ height: '100%', display: 'flex' }}>
                <iframe
                    src={fileUrl}
                    title={fileName}
                    frameBorder="0"
                    style={{ flex: 1, width: '100%', height: '100%', border: 'none' }}
                />
            </div>
        </Window>
    );
};

export default FileViewer;
