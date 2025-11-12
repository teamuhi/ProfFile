import { useMemo, useState } from 'react';
import { ChatbotContext } from './ChatbotContextInstance';

export function ChatbotProvider({ children }) {
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  const value = useMemo(() => {
    const toggleChatbot = () => {
      setIsChatbotOpen(prev => !prev);
    };

    return {
      isChatbotOpen,
      setIsChatbotOpen,
      toggleChatbot,
    };
  }, [isChatbotOpen]);

  return (
    <ChatbotContext.Provider value={value}>
      {children}
    </ChatbotContext.Provider>
  );
}
