import React, { useState, useRef } from 'react';
import '../styles/AnnouncementEditor.css';
import { useTheme } from '../contexts/ThemeContext';

const AnnouncementEditor = ({ 
  title, 
  content, 
  onTitleChange, 
  onContentChange, 
  placeholder = "Enter your announcement content here...",
  showPreview = true 
}) => {
  const [showFormattingGuide, setShowFormattingGuide] = useState(false);
  const textareaRef = useRef(null);
  const { isDarkMode } = useTheme();

  // Helper function to format markdown-like text (same as HomePage)
  const formatMarkdownText = (text) => {
    if (!text) return '';
    
    return text
      // Headers: # H1, ## H2, ### H3, #### H4, ##### H5, ###### H6
      .replace(/^#{6}\s+(.*)$/gm, '<h6>$1</h6>')
      .replace(/^#{5}\s+(.*)$/gm, '<h5>$1</h5>')
      .replace(/^#{4}\s+(.*)$/gm, '<h4>$1</h4>')
      .replace(/^#{3}\s+(.*)$/gm, '<h3>$1</h3>')
      .replace(/^#{2}\s+(.*)$/gm, '<h2>$1</h2>')
      .replace(/^#{1}\s+(.*)$/gm, '<h1>$1</h1>')
      // Links: [text](url) or [text](url "title")
      .replace(/\[([^\]]+)\]\(([^)]+)(?:\s+"([^"]*)")?\)/g, '<a href="$2" title="$3">$1</a>')
      // Strikethrough: ~~text~~
      .replace(/~~(.*?)~~/g, '<del>$1</del>')
      // Underline: __text__ (but not bold)
      .replace(/(?<!\*)\b__([^_\n]+?)__(?!\*)/g, '<u>$1</u>')
      // Bold: **text** (but not when used for underline)
      .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>')
      // Italic: *text* or _text_ (simple version without lookbehind)
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/(?<!\*)_([^_\n]+?)_(?!\*)/g, '<em>$1</em>')
      // Bold + Italic: ***text***
      .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
      // Line breaks
      .replace(/\n/g, '<br>');
  };

  // Formatting functions
  const insertFormatting = (before, after = '', placeholder = 'text') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    const textToInsert = selectedText || placeholder;
    
    const newText = content.substring(0, start) + before + textToInsert + after + content.substring(end);
    onContentChange(newText);
    
    // Set cursor position after the inserted text
    setTimeout(() => {
      const newCursorPos = start + before.length + textToInsert.length + after.length;
      textarea.focus();
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  // Link insertion function
  const insertLink = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    
    if (selectedText) {
      // If text is selected, wrap it as a link
      const url = prompt('Enter URL:');
      if (url) {
        const newText = content.substring(0, start) + `[${selectedText}](${url})` + content.substring(end);
        onContentChange(newText);
        
        setTimeout(() => {
          const newCursorPos = start + selectedText.length + url.length + 4; // 4 for []()
          textarea.focus();
          textarea.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);
      }
    } else {
      // If no text selected, insert placeholder link
      const linkText = prompt('Enter link text:');
      const url = prompt('Enter URL:');
      if (linkText && url) {
        const newText = content.substring(0, start) + `[${linkText}](${url})` + content.substring(end);
        onContentChange(newText);
        
        setTimeout(() => {
          const newCursorPos = start + linkText.length + url.length + 4;
          textarea.focus();
          textarea.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);
      }
    }
  };

  const formatButtons = [
    // Text Formatting Row
    {
      label: 'Bold',
      icon: 'B',
      action: () => insertFormatting('**', '**', 'bold text'),
      description: 'Make text bold'
    },
    {
      label: 'Italic',
      icon: 'I',
      action: () => insertFormatting('*', '*', 'italic text'),
      description: 'Make text italic'
    },
    {
      label: 'Underline',
      icon: 'U',
      action: () => insertFormatting('__', '__', 'underlined text'),
      description: 'Make text underlined'
    },
    {
      label: 'Strike',
      icon: 'S',
      action: () => insertFormatting('~~', '~~', 'strikethrough text'),
      description: 'Make text strikethrough'
    },
    {
      label: 'Bold + Italic',
      icon: 'BI',
      action: () => insertFormatting('***', '***', 'bold italic text'),
      description: 'Make text bold and italic'
    },
    // Headers Row
    {
      label: 'H1',
      icon: 'H1',
      action: () => insertFormatting('# ', '', 'Heading 1'),
      description: 'Large heading'
    },
    {
      label: 'H2',
      icon: 'H2',
      action: () => insertFormatting('## ', '', 'Heading 2'),
      description: 'Medium heading'
    },
    {
      label: 'H3',
      icon: 'H3',
      action: () => insertFormatting('### ', '', 'Heading 3'),
      description: 'Small heading'
    },
    // Special Functions Row
    {
      label: 'Link',
      icon: '🔗',
      action: insertLink,
      description: 'Insert link'
    },
    {
      label: 'Line Break',
      icon: '↵',
      action: () => insertFormatting('\n', '', ''),
      description: 'Insert line break'
    }
  ];

  return (
    <div className="announcement-editor">
      {/* Title Input */}
      <div className={`flex flex-col gap-[8px]`}>
        <label htmlFor="announcement-title" className={`text-[#374151] font-[600] text-[1rem] ${isDarkMode ? "!text-white" : ""}`}>Title</label>
        <input
          id="announcement-title"
          type="text"
          placeholder="Enter announcement title..."
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          className={`bg-white text-[#374151] border-[#e5e7eb] w-full py-[12px] outline-none px-[16px] border-[2px] rounded-[8px] text-[16px] font-[500] transition-all duration-200 ease-in-out hover:border-[#ad1212] focus:border-[#ad1212] ${isDarkMode ? "!bg-[#353535] !border-[rgba(255,255,255,0.2)] !text-white !font-[400] hover:!border-[#ad1212] focus:!border-[#ad1212]" : ""}`}
        />
      </div>

      {/* Content Editor */}
      <div className={`flex flex-col gap-[16px] min-h-0 overflow-visible`}>
        <div className={`bg-[#f8f9fa] border-[#e5e7eb] flex flex-col gap-[12px] p-[16px] border-[2px] rounded-[8px] rounded-bl-0 rounded-br-0 ${isDarkMode ? "!bg-[#353535] !border-[rgba(255,255,255,0.2)]" : ""}`}>
          <div className={`flex flex-col gap-[8px]`}>
            {/* Text Formatting Row */}
            <div className={`flex flex-wrap gap-[6px] justify-start`}>
              {formatButtons.slice(0, 5).map((button, index) => (
                <button
                  key={index}
                  type="button"
                  className={`bg-white text-[#374151] border-[#d1d5db] flex items-center gap-[6px] py-[8px] px-[12px] border-[1px] rounded-[6px] cursor-pointer text-[12px] font-[500] transition-all duration-200 ease-in-out hover:-translate-y-[1px] hover:bg-[#f3f4f6] hover:border-[#9ca3af] ${isDarkMode ? "!bg-[#282828] !border-[rgba(255,255,255,0.3)]" : ""}`}
                  onClick={button.action}
                  title={button.description}
                >
                  <span className={`font-[700] text-[#6b7280] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{button.icon}</span>
                  <span className={`text-[11px] ${isDarkMode ? "!text-[#dddddd]" : ""}`}>{button.label}</span>
                </button>
              ))}
            </div>
            
            {/* Headers and Special Functions Row */}
            <div className={`flex flex-wrap gap-[6px] justify-start`}>
              {formatButtons.slice(5).map((button, index) => (
                <button
                  key={index + 5}
                  type="button"
                  className={`bg-white text-[#374151] border-[#d1d5db] flex items-center gap-[6px] py-[8px] px-[12px] border-[1px] rounded-[6px] cursor-pointer text-[12px] font-[500] transition-all duration-200 ease-in-out hover:-translate-y-[1px] hover:bg-[#f3f4f6] hover:border-[#9ca3af] ${isDarkMode ? "!bg-[#282828] !border-[rgba(255,255,255,0.3)]" : ""}`}
                  onClick={button.action}
                  title={button.description}
                >
                  <span className={`font-[700] text-[#6b7280] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}>{button.icon}</span>
                  <span className={`text-[11px] ${isDarkMode ? "!text-[#dddddd]" : ""}`}>{button.label}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div className={`flex gap-[8px] justify-end mt-[8px]`}>
            <button
              type="button"
              className={`flex items-center gap-[6px] py-[8px] px-[12px] bg-[#e89906] !text-white border-none rounded-[6px] cursor-pointer text-[12px] font-[500] transition-all duration-200 ease-in-out hover:bg-[#c47b05]`}
              onClick={() => setShowFormattingGuide(!showFormattingGuide)}
              title="Show formatting help"
            >
              <ion-icon name="help-circle-outline" className={`text-[15px]`}></ion-icon>
              Help
            </button>
          </div>
        </div>

        {showFormattingGuide && (
          <div className="formatting-guide">
            <h4>Formatting Guide</h4>
            <div className="guide-examples">
              <div className="guide-section">
                <h5>Text Formatting</h5>
                <div className="guide-item">
                  <code>**bold text**</code>
                  <span>→ <strong>bold text</strong></span>
                </div>
                <div className="guide-item">
                  <code>*italic text*</code> or <code>_italic text_</code>
                  <span>→ <em>italic text</em></span>
                </div>
                <div className="guide-item">
                  <code>__underlined text__</code>
                  <span>→ <u>underlined text</u></span>
                </div>
                <div className="guide-item">
                  <code>~~strikethrough text~~</code>
                  <span>→ <del>strikethrough text</del></span>
                </div>
                <div className="guide-item">
                  <code>***bold italic***</code>
                  <span>→ <strong><em>bold italic</em></strong></span>
                </div>
              </div>
              
              <div className="guide-section">
                <h5>Headers</h5>
                <div className="guide-item">
                  <code># Heading 1</code>
                  <span>→ <h1 style={{fontSize: '1.2em', margin: '0', display: 'inline'}}>Heading 1</h1></span>
                </div>
                <div className="guide-item">
                  <code>## Heading 2</code>
                  <span>→ <h2 style={{fontSize: '1.1em', margin: '0', display: 'inline'}}>Heading 2</h2></span>
                </div>
                <div className="guide-item">
                  <code>### Heading 3</code>
                  <span>→ <h3 style={{fontSize: '1em', margin: '0', display: 'inline'}}>Heading 3</h3></span>
                </div>
              </div>
              
              <div className="guide-section">
                <h5>Links & Special</h5>
                <div className="guide-item">
                  <code>[link text](url)</code>
                  <span>→ <a href="#" style={{color: '#3b82f6'}}>link text</a></span>
                </div>
                <div className="guide-item">
                  <code>[link text](url "title")</code>
                  <span>→ <a href="#" style={{color: '#3b82f6'}} title="title">link text</a></span>
                </div>
                <div className="guide-item">
                  <code>Line break</code>
                  <span>→ Creates a new line</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className={`flex flex-1 flex-col`}>
          <textarea
            ref={textareaRef}
            placeholder={placeholder}
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            className={`bg-white text-[#374151] border-[#e5e7eb] w-full min-h-[200px] p-[16px] outline-none border-[2px] rounded-[8px] rounded-tl-0 rounded-tr-0 text-[14px] leading-[1.6] font-inherit resize-y transition-all duration-200 ease-in-out hover:border-[#b80f0f] focus:border-[#b80f0f] ${isDarkMode ? "!bg-[#353535] !border-[rgba(255,255,255,0.2)] !text-white !font-[400] hover:!border-[#ad1212] focus:!border-[#ad1212]" : ""}`}
            rows="8"
          />
        </div>

        {/* Always show preview pane */}
        <div className={`bg-[#f8f9fa] border-[2px] border-[#e5e7eb] rounded-[8px] mt-[16px] flex flex-col min-h-[200px] max-h-[300px] ${isDarkMode ? "!bg-[#353535] !border-[rgba(255,255,255,0.2)]" : ""}`}>
          <div className={`bg-[#ffa600] flex justify-between items-center py-[12px] px-[16px] rounded-t-[6px]`}>
            <h4 className={`text-[#24252a] text-[16px] font-[600]`}>Live Preview</h4>
            <div className={`flex items-center gap-[8px]`}>
              <span className={`bg-[#10b981] text-white py-[2px] px-[8px] rounded-[12px] text-[11px] font-[500]`}>
                {content ? 'Live' : 'Empty'}
              </span>
            </div>
          </div>
          <div className={`bg-white flex-1 p-[16px] overflow-y-auto max-h-[300px] ${isDarkMode ? "!bg-[#353535]" : ""}`}>
            <div 
              className={`p-[20px] flex flex-col overflow-hidden text-[#222222] ${isDarkMode ? "!text-[#eeeeee]" : ""}`}
              dangerouslySetInnerHTML={{ 
                __html: content ? formatMarkdownText(content) : '<p class="text-[#9ca3af] italic text-center m-[20px_0] text-[1rem]">Start typing to see your formatted announcement...</p>'
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnnouncementEditor;
