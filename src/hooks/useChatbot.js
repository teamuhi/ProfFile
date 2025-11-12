import { useContext } from 'react';
import { ChatbotContext } from '../contexts/ChatbotContextInstance';

export function useChatbot() {
  const context = useContext(ChatbotContext);

  if (!context) {
    throw new Error('useChatbot must be used within a ChatbotProvider');
  }

  return context;
}
