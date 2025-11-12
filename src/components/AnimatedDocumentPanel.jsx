import { useState, useEffect } from 'react';
import '../css/AnimatedDocumentPanel.css';

const AnimatedDocumentPanel = () => {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isButtonHovered, setIsButtonHovered] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e) => {
      // Get mouse position relative to viewport
      setMousePosition({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener('mousemove', handleMouseMove);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // Listen for button hover events
  useEffect(() => {
    const signInButton = document.querySelector('.SignIn-button');
    
    if (signInButton) {
      const handleMouseEnter = () => setIsButtonHovered(true);
      const handleMouseLeave = () => setIsButtonHovered(false);

      signInButton.addEventListener('mouseenter', handleMouseEnter);
      signInButton.addEventListener('mouseleave', handleMouseLeave);

      return () => {
        signInButton.removeEventListener('mouseenter', handleMouseEnter);
        signInButton.removeEventListener('mouseleave', handleMouseLeave);
      };
    }
  }, []);

  // Calculate eye position based on mouse
  const calculateEyePosition = (documentRef) => {
    if (!documentRef) return { x: 0, y: 0 };

    const rect = documentRef.getBoundingClientRect();
    const documentCenterX = rect.left + rect.width / 2;
    const documentCenterY = rect.top + rect.height / 2;

    const angle = Math.atan2(
      mousePosition.y - documentCenterY,
      mousePosition.x - documentCenterX
    );

    // Limit eye movement range
    const distance = Math.min(
      Math.hypot(
        mousePosition.x - documentCenterX,
        mousePosition.y - documentCenterY
      ) / 50,
      1
    );

    return {
      x: Math.cos(angle) * distance * 8,
      y: Math.sin(angle) * distance * 8,
    };
  };

  const [doc1Ref, setDoc1Ref] = useState(null);
  const [doc2Ref, setDoc2Ref] = useState(null);
  const [doc3Ref, setDoc3Ref] = useState(null);
  const [doc4Ref, setDoc4Ref] = useState(null);

  const eye1Pos = calculateEyePosition(doc1Ref);
  const eye2Pos = calculateEyePosition(doc2Ref);
  const eye3Pos = calculateEyePosition(doc3Ref);
  const eye4Pos = calculateEyePosition(doc4Ref);

  return (
    <div className="animated-document-panel">
      {/* Background decorative elements */}
      <div className="floating-dots">
        <div className="dot dot-1"></div>
        <div className="dot dot-2"></div>
        <div className="dot dot-3"></div>
        <div className="dot dot-4"></div>
        <div className="dot dot-5"></div>
      </div>

      {/* Document Characters Container */}
      <div className="document-characters">
        
        {/* Purple Document - Back Left */}
        <div 
          ref={setDoc1Ref}
          className={`document-character doc-purple ${isButtonHovered ? 'excited' : ''}`}
        >
          <div className="document-body">
            <div className="document-lines">
              <div className="line"></div>
              <div className="line"></div>
              <div className="line short"></div>
            </div>
            <div className="document-fold"></div>
          </div>
          <div className="document-face">
            <div className="eyes">
              <div className="eye eye-left">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye1Pos.x}px, ${eye1Pos.y}px)`
                  }}
                ></div>
              </div>
              <div className="eye eye-right">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye1Pos.x}px, ${eye1Pos.y}px)`
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Dark Document - Back Right */}
        <div 
          ref={setDoc2Ref}
          className={`document-character doc-dark ${isButtonHovered ? 'excited' : ''}`}
        >
          <div className="document-body">
            <div className="document-lines">
              <div className="line"></div>
              <div className="line"></div>
              <div className="line short"></div>
            </div>
            <div className="document-fold"></div>
          </div>
          <div className="document-face">
            <div className="eyes">
              <div className="eye eye-left">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye2Pos.x}px, ${eye2Pos.y}px)`
                  }}
                ></div>
              </div>
              <div className="eye eye-right">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye2Pos.x}px, ${eye2Pos.y}px)`
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Orange Document - Front */}
        <div 
          ref={setDoc3Ref}
          className={`document-character doc-orange ${isButtonHovered ? 'excited' : ''}`}
        >
          <div className="document-body">
            <div className="document-lines">
              <div className="line"></div>
              <div className="line"></div>
              <div className="line short"></div>
            </div>
            <div className="document-fold"></div>
          </div>
          <div className="document-face">
            <div className="eyes">
              <div className="eye eye-left">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye3Pos.x}px, ${eye3Pos.y}px)`
                  }}
                ></div>
              </div>
              <div className="eye eye-right">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye3Pos.x}px, ${eye3Pos.y}px)`
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Yellow Document - Front Right */}
        <div 
          ref={setDoc4Ref}
          className={`document-character doc-yellow ${isButtonHovered ? 'excited' : ''}`}
        >
          <div className="document-body">
            <div className="document-lines">
              <div className="line"></div>
              <div className="line"></div>
              <div className="line short"></div>
            </div>
            <div className="document-fold"></div>
          </div>
          <div className="document-face">
            <div className="eyes">
              <div className="eye eye-left">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye4Pos.x}px, ${eye4Pos.y}px)`
                  }}
                ></div>
              </div>
              <div className="eye eye-right">
                <div 
                  className="pupil"
                  style={{
                    transform: `translate(${eye4Pos.x}px, ${eye4Pos.y}px)`
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AnimatedDocumentPanel;
