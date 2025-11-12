const { getFirestore } = require('../config/firebase');

/**
 * Service for managing user memories and context
 * Stores personal information, preferences, and context from conversations
 */
class UserMemoryService {
  constructor() {
    this.db = getFirestore();
  }

  /**
   * Extract memory-worthy information from user message
   * @param {string} message - User's message
   * @returns {Array} - Array of detected memories
   */
  extractMemories(message) {
    const memories = [];
    const lowerMessage = message.toLowerCase();

    // Pattern: "I used to live in [location]"
    const liveInPattern = /i (?:used to )?live(?:d)? in ([a-zA-Z\s,]+)/i;
    const liveMatch = message.match(liveInPattern);
    if (liveMatch) {
      memories.push({
        type: 'location',
        category: 'personal_info',
        key: 'lived_in',
        value: liveMatch[1].trim(),
        context: 'Previous or current residence'
      });
    }

    // Pattern: "I love [thing]" or "I like [thing]"
    const lovePattern = /i (?:love|like|enjoy|prefer) ([a-zA-Z\s,]+?)(?:\.|,|!|\?|$)/i;
    const loveMatch = message.match(lovePattern);
    if (loveMatch) {
      memories.push({
        type: 'preference',
        category: 'interests',
        key: 'likes',
        value: loveMatch[1].trim(),
        context: 'User preference or interest'
      });
    }

    // Pattern: "I am a [profession/role]"
    const professionPattern = /i am (?:a |an )?([a-zA-Z\s]+?)(?:\.|,|!|\?|$)/i;
    if (lowerMessage.includes('i am a') || lowerMessage.includes('i am an')) {
      const profMatch = message.match(professionPattern);
      if (profMatch) {
        const value = profMatch[1].trim();
        // Filter out common non-profession phrases
        if (!['happy', 'sad', 'tired', 'busy', 'here', 'there'].includes(value.toLowerCase())) {
          memories.push({
            type: 'identity',
            category: 'personal_info',
            key: 'profession_or_role',
            value: value,
            context: 'Professional or personal identity'
          });
        }
      }
    }

    // Pattern: "My [relation] is [name]"
    const relationPattern = /my (husband|wife|son|daughter|father|mother|brother|sister|partner|spouse) is ([a-zA-Z\s]+?)(?:\.|,|!|\?|$)/i;
    const relationMatch = message.match(relationPattern);
    if (relationMatch) {
      memories.push({
        type: 'relationship',
        category: 'personal_info',
        key: `${relationMatch[1]}_name`,
        value: relationMatch[2].trim(),
        context: `Name of user's ${relationMatch[1]}`
      });
    }

    // Pattern: "I work at/in [place]"
    const workPattern = /i work (?:at|in|for) ([a-zA-Z\s,&]+?)(?:\.|,|!|\?|$)/i;
    const workMatch = message.match(workPattern);
    if (workMatch) {
      memories.push({
        type: 'work',
        category: 'professional',
        key: 'workplace',
        value: workMatch[1].trim(),
        context: 'User workplace'
      });
    }

    // Pattern: "I studied [subject/degree]"
    const studyPattern = /i studied ([a-zA-Z\s,]+?)(?:\.|,|!|\?|at|in|$)/i;
    const studyMatch = message.match(studyPattern);
    if (studyMatch) {
      memories.push({
        type: 'education',
        category: 'professional',
        key: 'field_of_study',
        value: studyMatch[1].trim(),
        context: 'Educational background'
      });
    }

    // Pattern: "My birthday is [date]"
    const birthdayPattern = /my birthday is (?:on )?([a-zA-Z0-9\s,]+?)(?:\.|,|!|\?|$)/i;
    const birthdayMatch = message.match(birthdayPattern);
    if (birthdayMatch) {
      memories.push({
        type: 'date',
        category: 'personal_info',
        key: 'birthday',
        value: birthdayMatch[1].trim(),
        context: 'User birthday'
      });
    }

    // Pattern: "I hate/dislike [thing]"
    const dislikePattern = /i (?:hate|dislike|don't like) ([a-zA-Z\s,]+?)(?:\.|,|!|\?|$)/i;
    const dislikeMatch = message.match(dislikePattern);
    if (dislikeMatch) {
      memories.push({
        type: 'preference',
        category: 'interests',
        key: 'dislikes',
        value: dislikeMatch[1].trim(),
        context: 'User dislikes'
      });
    }

    // Pattern: "I'm from [location]"
    const fromPattern = /i'?m from ([a-zA-Z\s,]+?)(?:\.|,|!|\?|$)/i;
    const fromMatch = message.match(fromPattern);
    if (fromMatch) {
      memories.push({
        type: 'location',
        category: 'personal_info',
        key: 'origin',
        value: fromMatch[1].trim(),
        context: 'Place of origin'
      });
    }

    return memories;
  }

  /**
   * Save a memory to Firestore
   * @param {string} userId - User ID
   * @param {Object} memory - Memory object
   */
  async saveMemory(userId, memory) {
    try {
      const memoryRef = this.db.collection('users').doc(userId).collection('memories');
      
      // Check if similar memory already exists
      const existingQuery = await memoryRef
        .where('key', '==', memory.key)
        .where('category', '==', memory.category)
        .limit(1)
        .get();

      const memoryData = {
        ...memory,
        timestamp: new Date(),
        updatedAt: new Date()
      };

      if (!existingQuery.empty) {
        // Update existing memory
        const existingDoc = existingQuery.docs[0];
        await existingDoc.ref.update({
          value: memory.value,
          context: memory.context,
          updatedAt: new Date()
        });
        console.log(`✅ Updated memory for user ${userId}: ${memory.key} = ${memory.value}`);
        return { id: existingDoc.id, ...memoryData, updated: true };
      } else {
        // Create new memory
        const docRef = await memoryRef.add(memoryData);
        console.log(`✅ Saved new memory for user ${userId}: ${memory.key} = ${memory.value}`);
        return { id: docRef.id, ...memoryData, updated: false };
      }
    } catch (error) {
      console.error('❌ Error saving memory:', error);
      throw error;
    }
  }

  /**
   * Get all memories for a user
   * @param {string} userId - User ID
   * @returns {Array} - Array of memories
   */
  async getUserMemories(userId) {
    try {
      const memoriesSnapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('memories')
        .orderBy('updatedAt', 'desc')
        .get();

      const memories = [];
      memoriesSnapshot.forEach(doc => {
        memories.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return memories;
    } catch (error) {
      console.error('❌ Error getting user memories:', error);
      return [];
    }
  }

  /**
   * Get memories by category
   * @param {string} userId - User ID
   * @param {string} category - Memory category
   * @returns {Array} - Array of memories
   */
  async getMemoriesByCategory(userId, category) {
    try {
      const memoriesSnapshot = await this.db
        .collection('users')
        .doc(userId)
        .collection('memories')
        .where('category', '==', category)
        .orderBy('updatedAt', 'desc')
        .get();

      const memories = [];
      memoriesSnapshot.forEach(doc => {
        memories.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return memories;
    } catch (error) {
      console.error('❌ Error getting memories by category:', error);
      return [];
    }
  }

  /**
   * Delete a memory
   * @param {string} userId - User ID
   * @param {string} memoryId - Memory ID
   */
  async deleteMemory(userId, memoryId) {
    try {
      await this.db
        .collection('users')
        .doc(userId)
        .collection('memories')
        .doc(memoryId)
        .delete();
      
      console.log(`✅ Deleted memory ${memoryId} for user ${userId}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error deleting memory:', error);
      throw error;
    }
  }

  /**
   * Process a message and extract/save memories
   * @param {string} userId - User ID
   * @param {string} message - User message
   * @returns {Array} - Array of saved memories
   */
  async processMessageForMemories(userId, message) {
    try {
      const detectedMemories = this.extractMemories(message);
      const savedMemories = [];

      for (const memory of detectedMemories) {
        const saved = await this.saveMemory(userId, memory);
        savedMemories.push(saved);
      }

      return savedMemories;
    } catch (error) {
      console.error('❌ Error processing message for memories:', error);
      return [];
    }
  }

  /**
   * Get memory context for AI prompts
   * @param {string} userId - User ID
   * @returns {string} - Formatted memory context
   */
  async getMemoryContext(userId) {
    try {
      const memories = await this.getUserMemories(userId);
      
      if (memories.length === 0) {
        return '';
      }

      let context = '\n\n**User Context (from previous conversations):**\n';
      
      // Group by category
      const grouped = memories.reduce((acc, memory) => {
        if (!acc[memory.category]) {
          acc[memory.category] = [];
        }
        acc[memory.category].push(memory);
        return acc;
      }, {});

      for (const [category, items] of Object.entries(grouped)) {
        context += `\n**${category.replace('_', ' ').toUpperCase()}:**\n`;
        items.forEach(item => {
          context += `- ${item.context}: ${item.value}\n`;
        });
      }

      return context;
    } catch (error) {
      console.error('❌ Error getting memory context:', error);
      return '';
    }
  }
}

module.exports = new UserMemoryService();
