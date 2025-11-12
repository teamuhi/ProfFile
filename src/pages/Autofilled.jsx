import React, { useState } from 'react';
import '../css/Autofilled.css';
import '../App.css';
import TopNavBar from '../components/TopNavBar';
import SideBar from '../components/SideBar';
import DocsList from '../components/DocsList';

function Autofilled() {
    const [showSidebar, setShowSidebar] = useState(true);
    const [showDocsList, setShowDocsList] = useState(true); // <-- Add this

    return (
        <>
            <div className="main-page-vertical-container">
                <TopNavBar />
                <div className="main-page-horizontal-container">
                    <SideBar />
                    <div className="main-content" style={{ position: 'relative' }}>
                        {showDocsList && (
                            <DocsList onHide={() => setShowDocsList(false)} />
                        )}
                        {/* Unhide button */}
                        {!showDocsList && (
                            <button
                                className="docslist-unhide-btn"
                                style={{
                                    position: "absolute",
                                    top: "20px",
                                    left: "20px",
                                    zIndex: 200,
                                    padding: "0.5em",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    background: "#222",
                                    border: "none",
                                    borderRadius: "50%",
                                    width: "44px",
                                    height: "44px",
                                    cursor: "pointer",
                                    transition: "transform 0.18s, background 0.2s"
                                }}
                                onClick={() => setShowDocsList(true)}
                                title="Show Docs List"
                            >
                                <svg width="24" height="24" fill="none" viewBox="0 0 24 24">
                                    <path d="M10 6l6 6-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                            </button>
                        )}
                        {/* ...rest of your sidebar code... */}
                        {/* (no changes needed below) */}
                        {!showSidebar && (
                            <button
                                className="unhide-sidebar-btn"
                                onClick={() => setShowSidebar(true)}
                                title="Show autofilled values"
                                style={{
                                    position: 'absolute',
                                    top: 10,
                                    right: 32,
                                    zIndex: 10,
                                    background: '#fff',
                                    border: '1px solid #ddd',
                                    borderRadius: '50%',
                                    width: 50,
                                    height:50,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                    cursor: 'pointer',
                                    transition: 'background 0.2s'
                                }}
                            >
                                <span role="img" aria-label="unhide">
                                    <svg width="36" height="36" fill="none" viewBox="0 0 24 24">
                                        <path d="M15 6l-6 6 6 6" stroke="#444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                </span>
                            </button>
                        )}
                        {showSidebar && (
                            <div className="gen-right-sidebar">
                                {/* X button at the top right */}
                                <button
                                    className="hide-button sidebar-x-btn"
                                    onClick={() => setShowSidebar(false)}
                                    title="Close sidebar"
                                >
                                    &#10005;
                                </button>
                                <h3>Document Expiry: 09-11-2025</h3>
                                <h3>Autofilled values:</h3>
                                <div className="gen-sidebar-content">
                                    <p>Name</p>
                                    <p>Address</p>
                                    <p>Degree</p>
                                    <p>Department</p>
                                    <p>Classes</p>
                                    <p>Subject(s)</p>
                                    <p>Current Time</p>
                                    <p>Current Date</p>
                                    <p>Employee Number</p>
                                    <button
                                        className="hide-button"
                                        onClick={() => setShowSidebar(false)}
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

export default Autofilled;