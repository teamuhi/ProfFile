import { useEffect } from 'react';
import '../styles/ImageModal.css';

function ImageModal({ imageUrl, isOpen, onClose, altText = "Image" }) {
  // Handle ESC key to close modal
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  return (
    <div className="image-modal-overlay" onClick={onClose}>
      <div className="image-modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="image-modal-close-btn" onClick={onClose}>
          &times;
        </button>
        <img 
          src={imageUrl} 
          alt={altText}
          className="image-modal-img"
        />
      </div>
    </div>
  );
}

export default ImageModal;
