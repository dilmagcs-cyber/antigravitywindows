import Window from './Window';
import { FaImage } from 'react-icons/fa';
import './ImageViewer.css';

const ImageViewer = ({ isOpen, onClose, imageUrl, fileName, onStartClick }) => {
    return (
        <Window
            isOpen={isOpen}
            onClose={onClose}
            title={fileName || "Image Viewer"}
            icon={<FaImage color="#e8b339" />}
            defaultWidth={800}
            defaultHeight={600}
            resizable={true}
            className="image-viewer-window"
            isMinimized={false} // Viewers might not need minimization or it should be passed
            onMinimize={() => { }} // Placeholder or pass prop if needed
            onStartClick={onStartClick}
        >
            <div className="viewer-content">
                <img src={imageUrl} alt={fileName} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
        </Window>
    );
};

export default ImageViewer;
