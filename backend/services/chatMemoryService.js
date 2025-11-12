const { getFirestore } = require('../config/firebase');
const { FieldValue } = require('firebase-admin/firestore');

class ChatMemoryService {
  constructor() {
    this.conversationsCollection = 'chatbot_conversations';
    this.memoriesCollection = 'chatbot_memories';
  }

  /**
   * Save a chat message to Firestore
   */
  async saveMessage(userId, role, content, metadata = {}) {
    try {
      const db = getFirestore();
      const conversationRef = db.collection(this.conversationsCollection).doc(userId);

      const message = {
        role, // 'user' or 'model'
        content,
        timestamp: new Date().toISOString(), // Use ISO string instead of serverTimestamp in array
        ...metadata,
      };

      // Get or create conversation document
      const conversationDoc = await conversationRef.get();

      if (!conversationDoc.exists) {
        // Create new conversation
        await conversationRef.set({
          userId,
          messages: [message],
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        // Append message to existing conversation
        await conversationRef.update({
          messages: FieldValue.arrayUnion(message),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      console.log(`💾 Saved ${role} message for user ${userId}`);
      return message;
    } catch (error) {
      console.error('Error saving message:', error);
      throw error;
    }
  }

  /**
   * Get conversation history for a user
   */
  async getConversationHistory(userId, limit = 20) {
    try {
      const db = getFirestore();
      const conversationRef = db.collection(this.conversationsCollection).doc(userId);
      const conversationDoc = await conversationRef.get();

      if (!conversationDoc.exists) {
        return [];
      }

      const data = conversationDoc.data();
      const messages = data.messages || [];

      // Return the last N messages
      const recentMessages = messages.slice(-limit);

      // Convert to format expected by Gemini
      return recentMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
      }));
    } catch (error) {
      console.error('Error getting conversation history:', error);
      throw error;
    }
  }

  /**
   * Clear conversation history for a user
   */
  async clearConversationHistory(userId) {
    try {
      const db = getFirestore();
      const conversationRef = db.collection(this.conversationsCollection).doc(userId);

      await conversationRef.delete();
      console.log(`🗑️ Cleared conversation history for user ${userId}`);

      return { success: true };
    } catch (error) {
      console.error('Error clearing conversation history:', error);
      throw error;
    }
  }

  /**
   * Save a memory/preference for a user
   */
  async saveMemory(userId, key, value) {
    try {
      const db = getFirestore();
      const memoryRef = db.collection(this.memoriesCollection).doc(userId);

      const memoryData = {
        [key]: {
          value,
          updatedAt: FieldValue.serverTimestamp(),
        },
      };

      const memoryDoc = await memoryRef.get();

      if (!memoryDoc.exists) {
        // Create new memory document
        await memoryRef.set({
          userId,
          memories: memoryData,
          createdAt: FieldValue.serverTimestamp(),
        });
      } else {
        // Update existing memory
        await memoryRef.update({
          [`memories.${key}`]: {
            value,
            updatedAt: FieldValue.serverTimestamp(),
          },
        });
      }

      console.log(`🧠 Saved memory "${key}" for user ${userId}`);
      return { success: true, key, value };
    } catch (error) {
      console.error('Error saving memory:', error);
      throw error;
    }
  }

  /**
   * Get a specific memory for a user
   */
  async getMemory(userId, key) {
    try {
      const db = getFirestore();
      const memoryRef = db.collection(this.memoriesCollection).doc(userId);
      const memoryDoc = await memoryRef.get();

      if (!memoryDoc.exists) {
        return null;
      }

      const data = memoryDoc.data();
      const memory = data.memories?.[key];

      return memory ? memory.value : null;
    } catch (error) {
      console.error('Error getting memory:', error);
      throw error;
    }
  }

  /**
   * Get all memories for a user
   */
  async getAllMemories(userId) {
    try {
      const db = getFirestore();
      const memoryRef = db.collection(this.memoriesCollection).doc(userId);
      const memoryDoc = await memoryRef.get();

      if (!memoryDoc.exists) {
        return {};
      }

      const data = memoryDoc.data();
      const memories = data.memories || {};

      // Convert to simple key-value object
      const result = {};
      Object.keys(memories).forEach((key) => {
        result[key] = memories[key].value;
      });

      return result;
    } catch (error) {
      console.error('Error getting all memories:', error);
      throw error;
    }
  }

  /**
   * Delete a specific memory
   */
  async deleteMemory(userId, key) {
    try {
      const db = getFirestore();
      const memoryRef = db.collection(this.memoriesCollection).doc(userId);

      await memoryRef.update({
        [`memories.${key}`]: FieldValue.delete(),
      });

      console.log(`🗑️ Deleted memory "${key}" for user ${userId}`);
      return { success: true };
    } catch (error) {
      console.error('Error deleting memory:', error);
      throw error;
    }
  }

  /**
   * Get conversation statistics
   */
  async getConversationStats(userId) {
    try {
      const db = getFirestore();
      const conversationRef = db.collection(this.conversationsCollection).doc(userId);
      const conversationDoc = await conversationRef.get();

      if (!conversationDoc.exists) {
        return {
          totalMessages: 0,
          userMessages: 0,
          modelMessages: 0,
        };
      }

      const data = conversationDoc.data();
      const messages = data.messages || [];

      return {
        totalMessages: messages.length,
        userMessages: messages.filter((m) => m.role === 'user').length,
        modelMessages: messages.filter((m) => m.role === 'model').length,
        firstMessageAt: data.createdAt,
        lastMessageAt: data.updatedAt,
      };
    } catch (error) {
      console.error('Error getting conversation stats:', error);
      throw error;
    }
  }
}

module.exports = new ChatMemoryService();
