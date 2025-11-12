import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import '../css/DocsList.css';
import ProfFileLogo from '../assets/Prof-File logo.png';
import emptyList from '../assets/empty list bg.png';

function DocsList({ onHide }) {
  const dropdownRef = useRef(null);

  const [fileDropdownOpen, setFileDropdownOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const [showList, setShowList] = useState(true);

  const listRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
      setFileDropdownOpen(false);
    }

    document.addEventListener('click', handleClickOutside);

    const listEl = listRef.current;
    const handleScroll = () => setFileDropdownOpen(false);
    if (listEl) {
      listEl.addEventListener('scroll', handleScroll);
    }

    return () => {
      document.removeEventListener('click', handleClickOutside);
      if (listEl) {
        listEl.removeEventListener('scroll', handleScroll);
      }
    };
  }, []);

  function openFileDropdown(e) {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setDropdownPos({
      top: rect.top + window.scrollY + 10,
      left: rect.right + -10
    });
    setFileDropdownOpen(true);
  }

  const documents = Array.from({ length: 30 }, (_, i) => `DocumentDocument ${i + 1}`);

  // Unhide button when list is hidden
  if (!showList) {
    return (
      <button
        className="docslist-unhide-btn"
        onClick={() => setShowList(true)}
        title="Show Docs List"
      >
        Show Docs List
      </button>
    );
  }

  return (
    <div className="docs-list">
      <div className="upperPart" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <h1>Home</h1>
        <button
          className="docslist-hide-btn"
          onClick={onHide}
          title="Hide Docs List"
        >
          Hide
        </button>
      </div>

      <div className='below-upperPart'>
        <p className="docs-list-header">Recent Documents</p>
        <button className='clear-docsList'>Clear</button>
      </div>

      <ul className="list" ref={listRef}>
        {documents.map((doc, index) => (
          <li className="list-wrapper" key={index} data-tooltip={doc}>
            <div className="doc-info">
              <ion-icon class="doc-icon" name="document-text"></ion-icon>
              <span className="doc-name">{doc}</span>
            </div>
            <div className="fileMenu-wrapper"  onClick={openFileDropdown}>
              <div className="menu-wrapper">
                <div className="dots"></div>
                <div className="dots"></div>
                <div className="dots"></div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {createPortal(
        <div
          className={`file-dropdown-wrapper ${fileDropdownOpen ? 'fade-in' : 'fade-out'}`}
          style={{
            position: 'absolute',
            top: `${dropdownPos.top}px`,
            left: `${dropdownPos.left}px`,
            pointerEvents: fileDropdownOpen ? 'auto' : 'none'
          }}
        >
          <ul className="file-dropdown-list">
            <li>Rename</li>
            <li className="delete-item" >Delete</li>
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}

export default DocsList;

