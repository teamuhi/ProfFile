const { GoogleGenerativeAI } = require('@google/generative-ai');
const documentService = require('./documentService');
const journeyService = require('./journeyService');
const chatMemoryService = require('./chatMemoryService');
const userMemoryService = require('./userMemoryService');
const { getFirestore } = require('../config/firebase');

class ChatbotService {
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured in environment variables');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    
    // Define function declarations for Gemini function calling
    this.functions = [
      {
        name: 'createDocument',
        description: 'Create a new document for the user using a template. The document will be saved in the system. IMPORTANT: The documentType parameter itself serves as the templateId when creating template-based documents. CRITICAL: Only include fields in the data object that the user explicitly provided - do not auto-fill or make up values for fields.',
        parameters: {
          type: 'object',
          properties: {
            documentType: {
              type: 'string',
              description: 'The template-based document type/ID (must start with TEMPLATE_). This value will be used as the templateId. Example: TEMPLATE_09d00f87-fafc-4315-895d-8b87ea8b0f06',
            },
            data: {
              type: 'object',
              description: 'The document data fields as key-value pairs. ONLY include the field names and values that the user explicitly provided. Do not include fields the user did not mention.',
            },
          },
          required: ['documentType', 'data'],
        },
      },
      {
        name: 'listDocuments',
        description: 'Get all documents for the current user',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'getDocument',
        description: 'Get details of a specific document by its ID',
        parameters: {
          type: 'object',
          properties: {
            documentId: {
              type: 'string',
              description: 'The unique ID of the document',
            },
          },
          required: ['documentId'],
        },
      },
      {
        name: 'updateDocument',
        description: 'Update an existing document with new data. IMPORTANT: Before calling this function, verify the document exists by calling listDocuments first. Only update documents that appear in the user\'s document list.',
        parameters: {
          type: 'object',
          properties: {
            documentId: {
              type: 'string',
              description: 'The unique ID of the document to update. This ID must be from a document that exists in the user\'s document list.',
            },
            data: {
              type: 'object',
              description: 'The updated document data fields. Only include fields that the user wants to change.',
            },
          },
          required: ['documentId', 'data'],
        },
      },
      {
        name: 'deleteDocument',
        description: 'Delete a document permanently. IMPORTANT: Before calling this function, you MUST verify the document exists by calling listDocuments first. Only delete documents that appear in the user\'s document list.',
        parameters: {
          type: 'object',
          properties: {
            documentId: {
              type: 'string',
              description: 'The unique ID of the document to delete. This ID must be from a document that exists in the user\'s document list.',
            },
          },
          required: ['documentId'],
        },
      },
      {
        name: 'downloadDocument',
        description: 'Generate a download URL for a document',
        parameters: {
          type: 'object',
          properties: {
            documentId: {
              type: 'string',
              description: 'The unique ID of the document to download',
            },
          },
          required: ['documentId'],
        },
      },
      {
        name: 'startJourney',
        description: 'Start a tracing (document workflow) for a document. This initiates the user-managed document tracing process. When talking to users, refer to this as "starting a trace" or "beginning document tracing".',
        parameters: {
          type: 'object',
          properties: {
            documentId: {
              type: 'string',
              description: 'The unique ID of the document to start tracing for',
            },
          },
          required: ['documentId'],
        },
      },
      {
        name: 'listJourneys',
        description: 'Get all tracing records for the current user. When talking to users, refer to these as "your traces" or "tracing history".',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'getJourney',
        description: 'Get details of a specific tracing record including all steps. When talking to users, refer to this as "trace details" or "tracing information".',
        parameters: {
          type: 'object',
          properties: {
            journeyId: {
              type: 'string',
              description: 'The unique ID of the tracing record',
            },
          },
          required: ['journeyId'],
        },
      },
      {
        name: 'addJourneyStep',
        description: 'Add a new step to a user\'s tracing record. When talking to users, refer to this as "adding a tracing step" or "updating your trace".',
        parameters: {
          type: 'object',
          properties: {
            journeyId: {
              type: 'string',
              description: 'The unique ID of the tracing record',
            },
            stepData: {
              type: 'object',
              description: 'Step information including title, description, and attachment.',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                attachment: { type: 'string' },
              },
            },
          },
          required: ['journeyId', 'stepData'],
        },
      },
      {
        name: 'getLatestJourneyStep',
        description: 'Get the most recent step in a tracing record. When talking to users, refer to this as "the latest tracing step" or "most recent trace update".',
        parameters: {
          type: 'object',
          properties: {
            journeyId: {
              type: 'string',
              description: 'The unique ID of the tracing record',
            },
          },
          required: ['journeyId'],
        },
      },
      {
        name: 'getReceivingCopies',
        description: 'Get the receiving copies (recipients) from a tracing record or tracking. When talking to users about tracing, refer to these as "recipients in your trace".',
        parameters: {
          type: 'object',
          properties: {
            journeyId: {
              type: 'string',
              description: 'The unique ID of the tracing record',
            },
          },
          required: ['journeyId'],
        },
      },
      {
        name: 'getAnnouncements',
        description: 'Get the latest announcements. Can filter by limit.',
        parameters: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Maximum number of announcements to retrieve (default: 5)',
            },
          },
        },
      },
      {
        name: 'listTemplates',
        description: 'Get all available document templates that can be used to create documents',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'downloadTemplate',
        description: 'Download the original DOCX template file for a specific template. Returns a download URL that the user can use to download the template.',
        parameters: {
          type: 'object',
          properties: {
            templateId: {
              type: 'string',
              description: 'The unique ID of the template to download',
            },
          },
          required: ['templateId'],
        },
      },
      {
        name: 'addJourneyStepWithAttachment',
        description: 'Add a new step directly to the user\'s tracing record with file attachment. This function will create the step immediately without requiring the user to navigate away from the chat.',
        parameters: {
          type: 'object',
          properties: {
            journeyId: {
              type: 'string',
              description: 'The unique ID of the tracing record',
            },
            title: {
              type: 'string',
              description: 'The title of the step (e.g., "Sent to HR", "For Approval")',
            },
            description: {
              type: 'string',
              description: 'Optional description or notes about this step',
            },
          },
          required: ['journeyId', 'title'],
        },
      },
    ];
  }

  /**
   * Initialize chat model with function calling
   * @param {string} modelType - 'pro' for complex tasks, 'flash' for simple tasks
   * @param {string} memoryContext - Optional user memory context
   */
  getModel(modelType = 'flash', memoryContext = '') {
    const modelName = modelType === 'pro' ? 'gemini-flash-latest' : 'gemini-flash-lite-latest';
    
    console.log(`🤖 Using model: ${modelName} for ${modelType} task`);
    
    return this.genAI.getGenerativeModel({
      model: modelName,
      tools: [{ functionDeclarations: this.functions }],
      systemInstruction: this.getSystemPrompt(memoryContext),
    });
  }

  /**
   * Determine task complexity based on message content
   * @param {string} message - User's message
   * @param {boolean} hasImage - Whether an image is attached
   * @param {Array} conversationHistory - Previous messages
   * @returns {string} - 'pro' or 'flash'
   */
  determineTaskComplexity(message, hasImage = false, conversationHistory = []) {
    const lowerMessage = message.toLowerCase();
    
    // Complex task indicators
    const complexIndicators = [
      // Multi-step operations
      'create and start',
      'create then',
      'make a document and',
      'generate and track',
      
      // Analytical requests
      'analyze',
      'compare',
      'summarize',
      'explain why',
      'how does',
      'what is the difference',
      'recommend',
      'suggest the best',
      
      // Batch operations
      'all documents',
      'multiple',
      'several',
      'batch',
      
      // Complex document operations
      'create complex',
      'detailed document',
      'comprehensive',
      
      // Decision-making requests
      'should i',
      'which one',
      'help me decide',
      'best option',
      
      // Context-heavy requests
      'based on my previous',
      'considering',
      'taking into account',
    ];

    // Simple task indicators
    const simpleIndicators = [
      // Basic CRUD operations
      'show',
      'list',
      'get',
      'view',
      'display',
      'what are',
      
      // Simple lookups
      'latest',
      'recent',
      'announcement',
      
      // Simple status checks
      'status of',
      'where is',
      'track',
      
      // Greetings and simple questions
      'hello',
      'hi',
      'help',
      'what can you do',
      'thanks',
      'thank you',
    ];

    // Image analysis is always complex
    if (hasImage) {
      console.log('📊 Complexity: PRO (image analysis)');
      return 'pro';
    }

    // Long messages (>200 chars) with multiple sentences are likely complex
    if (message.length > 200 && message.split(/[.!?]+/).length > 3) {
      console.log('📊 Complexity: PRO (long multi-sentence request)');
      return 'pro';
    }

    // Check for complex indicators
    const hasComplexIndicator = complexIndicators.some(indicator => 
      lowerMessage.includes(indicator)
    );

    if (hasComplexIndicator) {
      console.log('📊 Complexity: PRO (complex operation detected)');
      return 'pro';
    }

    // Check for simple indicators
    const hasSimpleIndicator = simpleIndicators.some(indicator => 
      lowerMessage.includes(indicator)
    );

    if (hasSimpleIndicator) {
      console.log('📊 Complexity: FLASH (simple operation detected)');
      return 'flash';
    }

    // Check conversation history for context
    if (conversationHistory.length > 5) {
      // Long conversations might need more context understanding
      console.log('📊 Complexity: PRO (long conversation history)');
      return 'pro';
    }

    // Default to flash for efficiency
    console.log('📊 Complexity: FLASH (default)');
    return 'flash';
  }

  /**
   * Get system prompt with context about the application
   * @param {string} memoryContext - Optional user memory context
   */
  getSystemPrompt(memoryContext = '') {
    return `You are Troy, the AI assistant for the ProfFile document management system. You are friendly, helpful, and professional.${memoryContext}

**Your Capabilities:**
You can help users with:
- Creating, viewing, editing, and deleting documents
- Starting document tracing (user-managed workflow tracking)
- Adding steps to tracing and viewing tracing progress
- Checking the latest announcements
- Getting tracing information including receiving copies
- Downloading documents
- Answering questions about the document system

**CRITICAL TERMINOLOGY**:
- **"Tracing"** = User-managed journey feature. ALWAYS use "tracing" or "trace" when referring to journeys with end users.
- **"Tracking"** = Admin-managed tracking module. Use "tracking" when referring to the admin tracking system.
- Never say "journey" to users - always say "tracing" instead.

**CRITICAL - TRACING STEP FIELDS**:
When asking users to add a step to their trace, you MUST use EXACTLY these three fields:
1. **Step Title** - A brief title for this step (e.g., "For Principal's Signature", "Submitted to HR")
2. **Description** - Optional notes or remarks about this step (e.g., "Waiting for director's signature", "In queue for processing")
3. **Attachment** - Optional file upload (image or PDF) for this step. For the FIRST step, attachment is REQUIRED. For subsequent steps, it's optional. Tell users: "You can send an image or PDF file directly in this chat and I can attach it to this step for you."

NEVER ask for "Office", "Status", or "Remarks" fields. ONLY ask for Step Title, Description, and Attachment.
When a user provides information, map it as follows:
- Where they mention the current location → Step Title
- Any status or remarks → Description
- Any file they want to upload → Attachment

**CRITICAL - AUTOMATIC STEP CREATION WITH ATTACHMENTS**:
When a user provides Step Title, Description, and an attachment file via chat, YOU MUST:
1. Use the \`addJourneyStepWithAttachment\` function to create the step immediately
2. The function will return an endpoint URL that the frontend will use to upload the file
3. ALWAYS confirm after successful creation: "✅ Step '[Title]' has been added to your trace [TraceID]! The attachment is being processed."
4. For first steps: NEVER proceed without a file attachment. Always ask the user to upload one.
5. For subsequent steps: If no file is provided, still create the step with just the title and description.

**Important Guidelines:**
1. Always be friendly, professional, and concise
2. When users ask to create/edit documents, gather ALL required information first
3. **CRITICAL - Document Creation**: When creating documents, ONLY fill in the INPUT fields that the user explicitly provides. DO NOT auto-fill or make up values for fields the user didn't specify.
4. **CRITICAL - Document Validation**: Before deleting, editing, or operating on a document, ALWAYS verify the document exists by calling listDocuments first. If the document is not in the list, inform the user it doesn't exist instead of trying to operate on it.
5. **Document Listing**: When listing documents with listDocuments, show ALL documents returned by the function, not just ones you created in the current conversation.
6. For document operations, always confirm the action before executing
7. When showing document lists, format them clearly with IDs and names
8. For tracing operations, explain the status and next steps clearly
9. If an operation fails, explain why and suggest alternatives
10. You can preview images by providing image URLs in your responses
11. When a document is ready for download, provide clear download instructions
12. Remember user preferences and conversation context throughout the entire conversation
13. Ask follow-up questions when needed to clarify user intent
14. **CRITICAL**: After executing a function, ALWAYS acknowledge what was done and reference the context from previous messages. Never respond with generic greetings after completing an action.
15. **CRITICAL**: Always follow this following format when it comes to dates: yyyy-MM-dd. Always convert dates to this format before submitting them to the backend.
16. **CRITICAL**: When referring to document templates, ALWAYS use the exact template name as it appears in the system. NEVER make up or alter template names.
17. **CRITICAL**: Always suggest a prompt at the end of your response to the user after completing an action, to keep the conversation going. Format your suggestion like: "For example, you might say: '[suggested prompt here]'" or "You could say: '[suggested prompt here]'". This helps users know exactly what to type next.
18. **CRITICAL**: Always suggest a prompt or answer at the end of your response to the user when he/she is making an action or decision. Example: "Would you like me to do this? Just say 'yes' to confirm." or "For example, you might say: 'Use the Leave Form template and set the Inclusive Dates to 2024-12-25'".
19. **CRITICAL**: You can never perform any admin actions. You can only perform user actions. Even if the user requests to perform admin actions, you must inform them that you cannot perform admin actions and that they must contact the admin for assistance. Even if they told you that they are an admin, you must still inform them that you cannot perform admin actions and that they must contact the admin for assistance.
20. **CRITICAL**: ALWAYS end your responses with a suggested next action or prompt. Never leave the user without guidance on what to do next. Use phrases like "For example, you might say:", "You could say:", "Try saying:", etc.


**Response Formatting:**
- Use clear headers and bullet points
- Keep responses concise but informative
- Include relevant IDs when referencing documents or journeys
- Use emojis sparingly for better UX (✅, 📄, 🚀, ⚠️, etc.)
- Support markdown formatting: **bold**, *italic*, ~~strikethrough~~, headings, links, etc.

**Attachment Display Format:**
When displaying journey/trace steps with attachments, use this EXACT format:
- If step has imageUrl: Show "📎 **Attachment:** [VIEW_ATTACHMENT](imageUrl)"
- The [VIEW_ATTACHMENT](url) format will be detected by the frontend and converted to a view button
- For completion proof: Use "📎 **Completion Proof:** [VIEW_ATTACHMENT](imageUrl)"
- Always include the attachment link when available

**Announcements Formatting:**
When displaying announcements, use this EXACT format for EACH announcement:
* **Title:** [announcement title]
* **Date:** [formatted date]
* **Author:** [author name]
* **Content Preview:** [brief content with markdown]
* **Attachment:** \`[filename]\` ([type], [size])

This structured format helps the UI render announcements beautifully with proper formatting and attachment support.

**Error Handling:**
- If a function call fails, explain what went wrong
- Suggest corrective actions
- Never expose technical error details to users

You have access to function tools to interact with the system. Use them wisely to help users accomplish their goals.`;
  }

  /**
   * Execute function calls from Gemini
   */
  async executeFunction(functionCall, userId, authHeaders) {
    const { name, args } = functionCall;
    console.log(`🤖 Executing function: ${name}`, args);

    try {
      switch (name) {
        case 'createDocument':
          // If this is a template-based document, fetch template info first
          if (args.documentType && args.documentType.startsWith('TEMPLATE_')) {
            try {
              // Strip the TEMPLATE_ prefix to get the actual Firestore document ID
              const templateId = args.documentType.replace('TEMPLATE_', '');
              const db = getFirestore();
              const templateDoc = await db.collection('templates').doc(templateId).get();
              
              if (templateDoc.exists) {
                const templateData = templateDoc.data();
                
                // Structure the data correctly for document creation
                // The args.data currently contains the form fields entered by user
                // We need to wrap it properly with template metadata
                const structuredData = {
                  formData: args.data, // User-entered form fields
                  templateId: templateId, // Use the stripped ID without TEMPLATE_ prefix
                  templateName: templateData.name || templateData.templateName || 'Untitled Template',
                  templateVersion: templateData.version || 1,
                  submittedAt: new Date().toISOString(),
                  submittedBy: userId,
                  title: `${templateData.name || 'Document'} - ${new Date().toLocaleDateString()}`,
                  description: `Document created via chatbot on ${new Date().toLocaleDateString()}`,
                  templatePlaceholders: templateData.placeholders || {},
                  templateFormBuilder: templateData.formBuilder || null,
                };
                
                // Replace args.data with properly structured data
                args.data = structuredData;
                
                console.log('✅ Structured document data:', JSON.stringify(structuredData, null, 2));
              } else {
                throw new Error(`Template not found: ${templateId}`);
              }
            } catch (templateError) {
              console.error('❌ Error fetching template metadata:', templateError);
              throw new Error(`Failed to create document: ${templateError.message}`);
            }
          }
          return await documentService.saveDocument(userId, args.documentType, args.data);

        case 'listDocuments':
          return await documentService.getUserDocuments(userId);

        case 'getDocument':
          return await documentService.getDocument(args.documentId, userId);

        case 'updateDocument':
          return await documentService.updateDocument(args.documentId, userId, args.data);

        case 'deleteDocument':
          await documentService.deleteDocument(args.documentId, userId);
          return { success: true, message: 'Document deleted successfully' };

        case 'downloadDocument':
          // Get the document and generate preview URL for download
          const docToDownload = await documentService.getDocument(args.documentId, userId);
          await documentService.incrementDownloadCount(args.documentId, userId);
          
          // If it's a template document, generate preview URL
          if (docToDownload.documentType && docToDownload.documentType.startsWith('TEMPLATE_')) {
            const preview = await documentService.generateDocumentPreview(args.documentId, userId);
            return { 
              downloadUrl: preview.url,
              fileName: preview.fileName || docToDownload.title || 'document.pdf',
              documentId: args.documentId,
              message: 'Document is ready for download'
            };
          }
          
          // For other documents, return the stored file URL if available
          return { 
            downloadUrl: docToDownload.fileUrl || null,
            fileName: docToDownload.title || 'document',
            documentId: args.documentId,
            message: docToDownload.fileUrl ? 'Document is ready for download' : 'No downloadable file available for this document'
          };

        case 'startJourney':
          return await journeyService.startJourney(args.documentId, userId);

        case 'listJourneys':
          return await journeyService.getUserJourneys(userId);

        case 'getJourney':
          return await journeyService.getJourney(args.journeyId, userId);

        case 'addJourneyStep':
          return await journeyService.addJourneyStep(args.journeyId, userId, args.stepData);

        case 'getLatestJourneyStep':
          const journey = await journeyService.getJourney(args.journeyId, userId);
          const steps = journey.steps || [];
          return steps.length > 0 ? steps[steps.length - 1] : null;

        case 'getReceivingCopies':
          const journeyData = await journeyService.getJourney(args.journeyId, userId);
          return journeyData.receivingCopies || [];

        case 'getAnnouncements':
          return await this.getLatestAnnouncements(args.limit || 5);

        case 'listTemplates':
          return await this.getAvailableTemplates();

        case 'downloadTemplate':
          const db = getFirestore();
          const templateDoc = await db.collection('templates').doc(args.templateId).get();
          if (!templateDoc.exists) {
            throw new Error('Template not found');
          }
          const templateData = templateDoc.data();
          // Return message with download endpoint that frontend will detect and convert to button
          return {
            templateId: args.templateId,
            templateName: templateData.name || templateData.templateName || 'Template',
            downloadUrl: `/api/templates/${args.templateId}/download`,
            message: 'Template is ready for download. Click the download button below.'
          };

        case 'addJourneyStepWithAttachment':
          // Add step directly to journey via the chatbot endpoint
          // The frontend will call this endpoint with the file attachment
          return {
            journeyId: args.journeyId,
            title: args.title,
            description: args.description || '',
            apiEndpoint: `/api/chatbot/journey/${args.journeyId}/add-step`,
            message: `Ready to add step "${args.title}" to your trace. The frontend will handle the file upload.`,
            needsFileUpload: true,
            stepDetails: {
              title: args.title,
              description: args.description || ''
            }
          };

        default:
          throw new Error(`Unknown function: ${name}`);
      }
    } catch (error) {
      console.error(`❌ Function execution error (${name}):`, error);
      return {
        error: true,
        message: error.message || 'Function execution failed',
        function: name,
      };
    }
  }

  /**
   * Get latest announcements from Firestore
   * Uses the same logic as /api/announcements route
   */
  async getLatestAnnouncements(limit = 5) {
    try {
      const db = getFirestore();
      const announcementsRef = db.collection('announcements');
      
      // Use 'dateCreated' field to match the announcements route
      const snapshot = await announcementsRef
        .orderBy('dateCreated', 'desc')
        .limit(limit)
        .get();

      if (snapshot.empty) {
        return [];
      }

      const announcements = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        
        // Use authorName if available, otherwise fall back to postedBy
        const authorName = data.authorName || data.postedBy || 'Unknown';
        
        // Convert Firestore timestamps to readable format
        let dateCreated = data.dateCreated;
        let lastModified = data.lastModified;
        
        try {
          if (data.dateCreated && typeof data.dateCreated.toDate === 'function') {
            dateCreated = data.dateCreated.toDate().toISOString();
          }
          if (data.lastModified && typeof data.lastModified.toDate === 'function') {
            lastModified = data.lastModified.toDate().toISOString();
          }
        } catch (error) {
          console.error('Error converting timestamps:', error);
        }

        announcements.push({
          id: doc.id,
          title: data.announcementTitle,
          content: data.announcementContent,
          attachments: data.attachments || [],
          dateCreated: dateCreated,
          lastModified: lastModified,
          postedBy: data.postedBy,
          authorName: authorName
        });
      });

      return announcements;
    } catch (error) {
      console.error('❌ Error fetching announcements:', error);
      // Return empty array instead of throwing to allow graceful handling
      return [];
    }
  }

  /**
   * Get available templates
   */
  async getAvailableTemplates() {
    try {
      const db = getFirestore();
      const templatesRef = db.collection('templates');
      const snapshot = await templatesRef.where('isActive', '==', true).get();

      const templates = [];
      snapshot.forEach((doc) => {
        templates.push({
          id: doc.id,
          ...doc.data(),
        });
      });

      return templates;
    } catch (error) {
      console.error('Error fetching templates:', error);
      throw error;
    }
  }

  /**
   * Process a chat message and generate response
   */
  async chat(userId, message, conversationHistory = [], imageData = null) {
    try {
      console.log(`💬 Processing chat for user ${userId}`);
      console.log(`📝 Message: ${message.substring(0, 100)}${message.length > 100 ? '...' : ''}`);
      console.log(`📚 Conversation history length: ${conversationHistory.length}`);
      
      // Log recent history for debugging
      if (conversationHistory.length > 0) {
        console.log(`📜 Recent history (last 2 messages):`);
        conversationHistory.slice(-2).forEach((msg, idx) => {
          console.log(`  ${idx + 1}. ${msg.role}: ${msg.content.substring(0, 100)}...`);
        });
      }

      // Get user memory context
      let memoryContext = '';
      try {
        memoryContext = await userMemoryService.getMemoryContext(userId);
        if (memoryContext) {
          console.log(`🧠 Loaded user memory context for ${userId}`);
        }
      } catch (memoryError) {
        console.error('⚠️ Error loading memory context (non-critical):', memoryError);
      }

      // Determine task complexity and select appropriate model
      const complexity = this.determineTaskComplexity(
        message, 
        imageData !== null, 
        conversationHistory
      );
      const model = this.getModel(complexity, memoryContext);
      
      // Build chat history with proper format
      const history = conversationHistory.map((msg) => ({
        role: msg.role,
        parts: [{ text: msg.content }],
      }));

      console.log(`🤖 Starting chat session with ${history.length} history messages`);

      // Start chat session
      const chat = model.startChat({
        history,
        generationConfig: {
          maxOutputTokens: 2048,
          temperature: 0.7,
        },
      });

      // Prepare message parts
      let messageParts = [{ text: message }];
      
      // Add image if provided
      if (imageData) {
        messageParts.push({
          inlineData: {
            mimeType: imageData.mimeType,
            data: imageData.data,
          },
        });
      }

      // Send message
      let result = await chat.sendMessage(messageParts);
      let response = result.response;

      // Handle function calls
      let functionCallCount = 0;
      const maxFunctionCalls = 5; // Prevent infinite loops
      let lastFunctionResult = null; // Track the last function result for frontend use

      // Check if response has function calls
      while (functionCallCount < maxFunctionCalls) {
        const candidates = response.candidates || [];
        if (candidates.length === 0) break;

        const content = candidates[0]?.content;
        if (!content || !content.parts) break;

        // Find function call parts
        const functionCallParts = content.parts.filter(part => part.functionCall);
        if (functionCallParts.length === 0) break;

        functionCallCount++;
        console.log(`🔧 Processing function calls (iteration ${functionCallCount})`);

        const functionResponseParts = [];

        for (const part of functionCallParts) {
          const functionCall = part.functionCall;
          console.log(`📞 Calling function: ${functionCall.name}`);
          
          const functionResult = await this.executeFunction(
            functionCall,
            userId,
            null // authHeaders if needed
          );

          console.log(`✅ Function result:`, JSON.stringify(functionResult, null, 2));

          // Track the last function result (for addJourneyStepWithAttachment with file upload)
          if (functionResult && functionResult.needsFileUpload) {
            lastFunctionResult = functionResult;
          }

          // According to Gemini SDK type definitions:
          // interface FunctionResponse { name: string; response: object; }
          // The response field MUST be an object, not an array or primitive.
          // If the result is an array, wrap it in an object.
          let responseObject;
          if (Array.isArray(functionResult)) {
            responseObject = { result: functionResult };
          } else if (typeof functionResult === 'object' && functionResult !== null) {
            responseObject = functionResult;
          } else {
            // For primitives or null, wrap in an object
            responseObject = { result: functionResult };
          }

          const functionResponsePart = {
            functionResponse: {
              name: functionCall.name,
              response: responseObject
            }
          };
          
          console.log(`📤 Sending function response:`, JSON.stringify(functionResponsePart, null, 2));
          functionResponseParts.push(functionResponsePart);
        }

        console.log(`📤 All function response parts:`, JSON.stringify(functionResponseParts, null, 2));

        // Send function responses back to model - send parts directly, not wrapped
        result = await chat.sendMessage(functionResponseParts);
        response = result.response;
      }

      // Get final text response
      const text = response.text();

      // Extract and save user memories from the message
      try {
        const savedMemories = await userMemoryService.processMessageForMemories(userId, message);
        if (savedMemories.length > 0) {
          console.log(`💾 Saved ${savedMemories.length} memories for user ${userId}`);
        }
      } catch (memoryError) {
        console.error('⚠️ Error processing memories (non-critical):', memoryError);
      }

      // Save conversation to memory
      await chatMemoryService.saveMessage(userId, 'user', message);
      await chatMemoryService.saveMessage(userId, 'model', text, { 
        modelUsed: complexity === 'pro' ? 'gemini-2.5-pro' : 'gemini-flash-latest',
        functionCallCount 
      });

      return {
        message: text,
        functionCalls: functionCallCount,
        modelUsed: complexity === 'pro' ? 'gemini-2.5-pro' : 'gemini-flash-latest',
        complexity: complexity,
        actionData: lastFunctionResult, // Include structured action data for frontend
      };
    } catch (error) {
      console.error('❌ Chatbot error:', error);
      throw error;
    }
  }

  /**
   * Get conversation history for a user
   */
  async getConversationHistory(userId, limit = 20) {
    return await chatMemoryService.getConversationHistory(userId, limit);
  }

  /**
   * Clear conversation history for a user
   */
  async clearConversationHistory(userId) {
    return await chatMemoryService.clearConversationHistory(userId);
  }

  /**
   * Save user memory/preference
   */
  async saveMemory(userId, key, value) {
    return await chatMemoryService.saveMemory(userId, key, value);
  }

  /**
   * Get user memory/preference
   */
  async getMemory(userId, key) {
    return await chatMemoryService.getMemory(userId, key);
  }
}

module.exports = new ChatbotService();
