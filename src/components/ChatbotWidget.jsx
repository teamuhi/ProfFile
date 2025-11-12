import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import chatbotAPI from '../services/chatbotAPI';
import { auth } from '../config/firebase'
import { getApiBaseUrl } from '../utils/apiConfig';;
import { useChatbot } from '../hooks/useChatbot';
import '../css/ChatbotWidget.css';

const ChatbotWidget = () => {
  const { isChatbotOpen: isOpen, setIsChatbotOpen: setIsOpen } = useChatbot();
  const [isMaximized, setIsMaximized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [attachmentModal, setAttachmentModal] = useState({ isOpen: false, url: null, type: null });
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  // Load conversation history when widget opens
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      // Use requestAnimationFrame for smoother scrolling
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }, [messages.length]); // Only depend on length, not the entire array

  const loadHistory = async () => {
    try {
      const history = await chatbotAPI.getHistory(20);
      const formattedMessages = history.map((msg) => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        attachment: msg.attachment || null, // Load attachment from history
      }));
      setMessages(formattedMessages);
    } catch (error) {
      console.error('Failed to load history:', error);
    }
  };

  const handleSendMessage = useCallback(async () => {
    if (!inputMessage.trim() && !imageFile) return;

    const userMessage = {
      role: 'user',
      content: inputMessage,
      timestamp: new Date(),
      image: imagePreview,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await chatbotAPI.sendMessage(inputMessage, imageFile);
      
      const botMessage = {
        role: 'model',
        content: response.message,
        timestamp: new Date(),
        // Pre-compute all extraction data once, store it in the message
        // This prevents recalculation on every render
        _extracted: {
          downloadLinks: extractDownloadLinks(response.message),
          announcements: extractAnnouncementData(response.message),
          templateId: extractTemplateDownload(response.message),
          actionButtons: extractActionButtons(response.message),
          attachments: extractAttachments(response.message),
        },
        // Store action data for automatic frontend actions (e.g., file uploads)
        actionData: response.actionData,
      };

      setMessages((prev) => [...prev, botMessage]);
      
      // Handle file upload if needed (e.g., adding journey step with attachment)
      if (response.actionData && response.actionData.needsFileUpload && imageFile) {
        try {
          console.log('📤 Uploading file to journey step endpoint...');
          const result = await chatbotAPI.addJourneyStepWithAttachment(
            response.actionData.journeyId,
            response.actionData.title,
            response.actionData.description,
            imageFile
          );
          console.log('✅ Journey step created successfully:', result);
          
          // Add a confirmation message to the chat
          const confirmationMessage = {
            role: 'model',
            content: `✅ Step "${response.actionData.title}" has been successfully added to your trace!`,
            timestamp: new Date(),
            _extracted: {
              downloadLinks: [],
              announcements: [],
              templateId: null,
              actionButtons: [],
              attachments: [],
            },
          };
          setMessages((prev) => [...prev, confirmationMessage]);
        } catch (uploadError) {
          console.error('❌ Failed to upload file:', uploadError);
          const errorMsg = {
            role: 'model',
            content: `❌ Failed to add step with attachment. Error: ${uploadError.message}. Please try again.`,
            timestamp: new Date(),
            isError: true,
          };
          setMessages((prev) => [...prev, errorMsg]);
        }
      }
      
      // Clear image after sending
      setImageFile(null);
      setImagePreview(null);
    } catch (error) {
      const errorMessage = {
        role: 'model',
        content: `Sorry, I encountered an error: ${error.message}. Please try again.`,
        timestamp: new Date(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [inputMessage, imageFile, imagePreview]);

  // Removed handleKeyPress - now using onKeyDown directly in textarea for better performance

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleClearHistory = async () => {
    if (window.confirm('Are you sure you want to clear the conversation history?')) {
      try {
        await chatbotAPI.clearHistory();
        setMessages([]);
      } catch (error) {
        console.error('Failed to clear history:', error);
      }
    }
  };

  const extractDownloadLinks = (content) => {
    // Extract URLs that might be download links
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = content.match(urlRegex) || [];
    return urls.filter(url => url.includes('download') || url.includes('storage'));
  };

  const extractTemplateDownload = (content) => {
    // Check if content mentions template download or contains download endpoint
    if (content.toLowerCase().includes('download') && content.includes('/api/templates/')) {
      // Try to extract template ID from API endpoint pattern
      const match = content.match(/\/api\/templates\/([a-zA-Z0-9]+)\/download/);
      if (match && match[1]) {
        return match[1]; // Return template ID
      }
    }
    return null;
  };

  const extractAttachments = (content) => {
    // Extract [VIEW_ATTACHMENT](url) patterns
    const attachments = [];
    const pattern = /\[VIEW_ATTACHMENT\]\(([^)]+)\)/g;
    let match;
    
    while ((match = pattern.exec(content)) !== null) {
      const url = match[1];
      // Determine type from URL
      const type = url.toLowerCase().includes('.pdf') ? 'pdf' : 'image';
      attachments.push({ url, type });
    }
    
    return attachments;
  };

  const extractActionButtons = (content) => {
    // Extract suggested prompts/actions from AI response
    const actions = [];
    
    // Pattern 1: Look for bullet points or numbered lists with suggestions
    // e.g., "• Create a new document" or "1. View my documents"
    const listPattern = /^[\s]*[-*\d+.]\s+(.{10,150}?)(?:\n|$)/gm;
    let matches;
    while ((matches = listPattern.exec(content)) !== null) {
      const suggestion = matches[1].trim();
      // Only extract if it looks like an action (contains action verbs)
      if (/\b(create|view|start|show|list|add|download|upload|view|check|see)\b/i.test(suggestion)) {
        if (suggestion.length >= 10 && suggestion.length <= 150) {
          actions.push({
            type: 'suggested_action',
            label: suggestion,
            icon: '👉',
            suggestedPrompt: suggestion
          });
          if (actions.length >= 3) break; // Limit to 3 suggestions
        }
      }
    }
    
    // Pattern 2: Look for quoted suggestions
    if (actions.length === 0) {
      const quotedPattern = /["']([^"']{15,150}?)["']/g;
      let quoteMatches;
      const foundQuotes = new Set();
      while ((quoteMatches = quotedPattern.exec(content)) !== null) {
        const quote = quoteMatches[1].trim();
        if (/\b(create|view|start|show|list|add|download|upload|check|see)\b/i.test(quote) &&
            !foundQuotes.has(quote)) {
          foundQuotes.add(quote);
          actions.push({
            type: 'suggested_action',
            label: quote,
            icon: '👉',
            suggestedPrompt: quote
          });
          if (actions.length >= 3) break;
        }
      }
    }
    
    // Pattern 3: Look for "Try..." or "Ask me to..." patterns
    if (actions.length === 0) {
      const tryPattern = /(?:Try|Ask me to|You can|I can help you)\s+(?:to\s+)?([^.!?]{15,150})/gi;
      let tryMatches;
      const foundTries = new Set();
      while ((tryMatches = tryPattern.exec(content)) !== null) {
        const action = tryMatches[1].trim();
        // Clean up the action text
        const cleanAction = action
          .replace(/\*\*/g, '')
          .replace(/[`]/g, '')
          .trim();
        
        if (cleanAction.length >= 15 && cleanAction.length <= 150 && !foundTries.has(cleanAction)) {
          foundTries.add(cleanAction);
          actions.push({
            type: 'suggested_action',
            label: cleanAction,
            icon: '💡',
            suggestedPrompt: cleanAction
          });
          if (actions.length >= 3) break;
        }
      }
    }
    
    return actions;
  };

  const handleActionClick = async (action) => {
    // For suggested_action, just use the label as the prompt
    let prompt = '';
    
    if (action.type === 'suggested_action') {
      prompt = action.suggestedPrompt;
    } else {
      // Fallback for other action types (if any)
      prompt = action.suggestedPrompt || '';
    }
    
    // Send the prompt
    if (prompt) {
      setInputMessage(prompt);
      // Trigger send after a brief moment to show the message in input
      setTimeout(() => {
        handleSendMessage();
      }, 100);
    }
  };

  const handleTemplateDownload = async (templateId) => {
    try {
      console.log('📥 Starting template download:', templateId);
      
      // Get Firebase Auth token
      const user = auth.currentUser;
      if (!user) {
        console.error('❌ User not authenticated');
        throw new Error('User not authenticated');
      }
      
      const token = await user.getIdToken();
      console.log('✅ Got Firebase auth token');
      
      // Construct API URL
      const API_BASE_URL = getApiBaseUrl();
      const downloadUrl = `${API_BASE_URL}/api/templates/${templateId}/download`;
      console.log('📍 Download URL:', downloadUrl);
      
      const response = await fetch(downloadUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('📡 Response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Download failed' }));
        console.error('❌ Download failed:', errorData);
        throw new Error(errorData.error || 'Download failed');
      }
      
      console.log('✅ Response OK, creating blob...');
      const blob = await response.blob();
      console.log('✅ Blob created, size:', blob.size, 'bytes');
      
      // Get filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = `template-${templateId}.docx`;
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }
      console.log('📄 Filename:', filename);
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      // Cleanup
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      console.log('✅ Template download completed successfully');
    } catch (error) {
      console.error('❌ Template download error:', error);
      alert(`Failed to download template: ${error.message}`);
    }
  };

  const handleViewAttachment = (url, type) => {
    setAttachmentModal({ isOpen: true, url, type });
  };

  const handleDownloadAttachment = async (url) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = url.split('/').pop() || 'attachment';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const extractAnnouncementData = (content) => {
    // Try to extract structured announcement data from AI response
    const announcements = [];
    
    // Match announcement sections (looking for title patterns)
    const titleRegex = /\*\*Title:\*\*\s*(.+?)(?=\n|$)/gi;
    const matches = [...content.matchAll(titleRegex)];
    
    if (matches.length > 0) {
      // We have structured announcements
      const sections = content.split(/(?=\*\*Title:\*\*)/);
      
      sections.forEach(section => {
        if (section.includes('**Title:**')) {
          const title = section.match(/\*\*Title:\*\*\s*(.+?)(?=\n|$)/)?.[1]?.trim();
          const date = section.match(/\*\*Date:\*\*\s*(.+?)(?=\n|$)/)?.[1]?.trim();
          const author = section.match(/\*\*Author:\*\*\s*(.+?)(?=\n|$)/)?.[1]?.trim();
          const contentMatch = section.match(/\*\*Content.*?:\*\*\s*(.+?)(?=\n\*\*|\n\n|$)/s)?.[1]?.trim();
          const attachmentMatch = section.match(/\*\*Attachment:\*\*\s*`(.+?)`\s*\((.+?),\s*(.+?)\)/);
          
          if (title) {
            announcements.push({
              title,
              date,
              author,
              content: contentMatch,
              attachment: attachmentMatch ? {
                name: attachmentMatch[1],
                type: attachmentMatch[2],
                size: attachmentMatch[3]
              } : null
            });
          }
        }
      });
    }
    
    return announcements;
  };

  const handleViewAnnouncements = () => {
    setIsOpen(false);
    navigate('/announcements');
  };

  const renderMessage = (message, index) => {
    const isUser = message.role === 'user';
    
    // Use pre-computed extraction data if available (for bot messages)
    // This prevents expensive recalculation on every render
    let downloadLinks = [];
    let announcements = [];
    let templateId = null;
    let actionButtons = [];
    let attachments = [];
    
    if (message._extracted) {
      downloadLinks = message._extracted.downloadLinks;
      announcements = message._extracted.announcements;
      templateId = message._extracted.templateId;
      actionButtons = message._extracted.actionButtons;
      attachments = message._extracted.attachments;
    } else if (!isUser) {
      // Fallback for messages without pre-computed data (e.g., loaded from history)
      downloadLinks = extractDownloadLinks(message.content);
      announcements = extractAnnouncementData(message.content);
      templateId = extractTemplateDownload(message.content);
      actionButtons = extractActionButtons(message.content);
      attachments = extractAttachments(message.content);
    }

    return (
  <Motion.div
        key={index}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`chatbot-message ${isUser ? 'user-message' : 'bot-message'} ${message.isError ? 'error-message' : ''}`}
      >
        <div className="message-avatar">
          {isUser ? '👤' : '🤖'}
        </div>
        <div className="message-content">
          {message.image && (
            <img src={message.image} alt="User uploaded" className="message-image" />
          )}
          
          {/* Display attachment from history */}
          {message.attachment && (
            <div className="message-attachment">
              <img src={message.attachment} alt="Attachment" className="message-attachment-image" />
            </div>
          )}
          
          {/* Render markdown for bot messages */}
          {!isUser ? (
            <div className="message-text markdown-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content.replace(/\[VIEW_ATTACHMENT\]\([^)]+\)/g, '')}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="message-text">{message.content}</div>
          )}
          
          {/* Render template download button */}
          {templateId && (
            <div className="action-buttons-container">
              <button
                onClick={() => handleTemplateDownload(templateId)}
                className="download-button"
              >
                📥 Download Template
              </button>
            </div>
          )}
          
          {/* Attachment view buttons */}
          {attachments.length > 0 && (
            <div className="attachment-buttons-container">
              {attachments.map((attachment, idx) => (
                <button
                  key={idx}
                  onClick={() => handleViewAttachment(attachment.url, attachment.type)}
                  className="attachment-view-button"
                >
                  📎 View Attachment {attachments.length > 1 ? `${idx + 1}` : ''}
                </button>
              ))}
            </div>
          )}
          
          {/* Render action buttons */}
          {actionButtons.length > 0 && (
            <div className="action-buttons-container">
              {actionButtons.map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleActionClick(action)}
                  className="action-button"
                >
                  {action.icon} {action.label}
                </button>
              ))}
            </div>
          )}
          
          {/* Render structured announcements if detected */}
          {announcements.length > 0 && (
            <div className="announcements-container">
              {announcements.map((announcement, idx) => (
                <div key={idx} className="announcement-card">
                  <div className="chatbot-announcement-header">
                    <h4>{announcement.title}</h4>
                    {announcement.author && (
                      <p className="announcement-author">By {announcement.author}</p>
                    )}
                    {announcement.date && (
                      <p className="announcement-date">{announcement.date}</p>
                    )}
                  </div>
                  
                  {announcement.content && (
                    <div className="announcement-content">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {announcement.content}
                      </ReactMarkdown>
                    </div>
                  )}
                  
                  {announcement.attachment && (
                    <div className="announcement-attachment">
                      <div className="attachment-icon">
                        {announcement.attachment.type.toLowerCase().includes('image') ? '🖼️' : '📎'}
                      </div>
                      <div className="attachment-info">
                        <p className="attachment-name">{announcement.attachment.name}</p>
                        <p className="attachment-meta">
                          {announcement.attachment.type} • {announcement.attachment.size}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              
              <button 
                onClick={handleViewAnnouncements}
                className="view-announcements-button"
              >
                📢 View All Announcements
              </button>
            </div>
          )}
          
          {downloadLinks.length > 0 && announcements.length === 0 && (
            <div className="download-links">
              {downloadLinks.map((link, idx) => (
                <a
                  key={idx}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="download-button"
                >
                  📥 Download Document
                </a>
              ))}
            </div>
          )}
          <div className="message-timestamp">
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        </div>
  </Motion.div>
    );
  };

  // Pre-compute which messages to display (only last 50)
  const messagesToDisplay = useMemo(() => {
    const maxMessagesToDisplay = 50;
    const startIdx = Math.max(0, messages.length - maxMessagesToDisplay);
    return {
      startIdx,
      list: messages.slice(startIdx)
    };
  }, [messages]);

  return (
    <>
      {/* Floating chat button */}
  <Motion.button
        className="chatbot-toggle-button"
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        aria-label="Chat with Troy"
      >
        {isOpen ? '✕' : '💬'}
  </Motion.button>

      {/* Chat window */}
      <AnimatePresence>
        {isOpen && (
          <Motion.div
            className={`chatbot-window ${isMaximized ? 'maximized' : ''}`}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            {/* Header */}
            <div className="chatbot-header">
              <div className="chatbot-header-title">
                <span className="chatbot-icon">🤖</span>
                <div>
                  <h3>Troy - AI Assistant</h3>
                  <p className="chatbot-status">Online</p>
                </div>
              </div>
              <div className="chatbot-header-actions">
                <button
                  onClick={handleClearHistory}
                  className="header-action-button"
                  title="Clear history"
                >
                  🗑️
                </button>
                <button
                  onClick={() => setIsMaximized(!isMaximized)}
                  className="header-action-button"
                  title={isMaximized ? "Restore" : "Maximize"}
                >
                  {isMaximized ? '🗗' : '🗖'}
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="header-action-button"
                  title="Close"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="chatbot-messages">
              {messages.length === 0 && (
                <div className="chatbot-welcome">
                  <h4>👋 Hello! I'm Troy, your AI assistant</h4>
                  <p>I can help you with:</p>
                  <ul>
                    <li>📄 Creating and managing documents</li>
                    <li>� Starting and tracking document tracing</li>
                    <li>📢 Getting latest announcements</li>
                    <li>📥 Downloading documents</li>
                    <li>❓ Answering your questions</li>
                  </ul>
                  <p>How can I assist you today?</p>
                </div>
              )}
              {messagesToDisplay.list.map((message, idx) => (
                <MemoizedMessage
                  key={`${message.timestamp}-${idx}`}
                  message={message}
                  index={messagesToDisplay.startIdx + idx}
                  renderMessage={renderMessage}
                />
              ))}
              {isLoading && (
                <div className="chatbot-message bot-message">
                  <div className="message-avatar">🤖</div>
                  <div className="message-content">
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Image preview */}
            {imagePreview && (
              <div className="chatbot-image-preview">
                <img src={imagePreview} alt="Preview" />
                <button
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  className="remove-image-button"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Input */}
            <div className="chatbot-input-container">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageSelect}
                accept="image/*"
                style={{ display: 'none' }}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="chatbot-attach-button"
                title="Attach image"
              >
                📎
              </button>
              <textarea
                value={inputMessage}
                onChange={(e) => {
                  // Direct state update without any delays
                  const value = e.target.value;
                  setInputMessage(value);
                }}
                onKeyDown={(e) => {
                  // Changed from onKeyPress to onKeyDown for better responsiveness
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Type your message..."
                className="chatbot-input"
                rows={1}
                disabled={isLoading}
              />
              <button
                onClick={handleSendMessage}
                className="chatbot-send-button"
                disabled={isLoading || (!inputMessage.trim() && !imageFile)}
              >
                {isLoading ? '⏳' : '📤'}
              </button>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Attachment Modal */}
      <AnimatePresence>
        {attachmentModal.isOpen && (
          <Motion.div
            className="attachment-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAttachmentModal({ isOpen: false, url: null, type: null })}
          >
            <Motion.div
              className="attachment-modal-content"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="attachment-modal-header">
                <h3>📎 Attachment Preview</h3>
                <button
                  onClick={() => setAttachmentModal({ isOpen: false, url: null, type: null })}
                  className="attachment-modal-close"
                >
                  ✕
                </button>
              </div>
              
              <div className="attachment-modal-body">
                {attachmentModal.type === 'pdf' ? (
                  <iframe
                    src={attachmentModal.url}
                    title="PDF Preview"
                    className="attachment-pdf-preview"
                  />
                ) : (
                  <img
                    src={attachmentModal.url}
                    alt="Attachment"
                    className="attachment-image-preview"
                  />
                )}
              </div>
              
              <div className="attachment-modal-footer">
                <button
                  onClick={() => handleDownloadAttachment(attachmentModal.url)}
                  className="attachment-download-button"
                >
                  📥 Download
                </button>
                <button
                  onClick={() => window.open(attachmentModal.url, '_blank')}
                  className="attachment-open-button"
                >
                  🔗 Open in New Tab
                </button>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

// Memoized message component to prevent re-renders of individual messages
const MemoizedMessage = memo(({ message, index, renderMessage }) => {
  return renderMessage(message, index);
}, (prevProps, nextProps) => {
  // Custom comparison - only re-render if message content changed
  return prevProps.message.content === nextProps.message.content && 
         prevProps.message.timestamp === nextProps.message.timestamp;
});

export default ChatbotWidget;
