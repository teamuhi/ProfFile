// package.json dependencies needed:
/*
{
  "dependencies": {
    "express": "^4.18.2",
    "multer": "^1.4.5-lts.1",
    "docxtemplater": "^3.40.0",
    "pizzip": "^3.1.4",
    "cors": "^2.8.5",
    "firebase-admin": "^11.11.0",
    "libreoffice-convert": "^1.4.0",
    "mammoth": "^1.6.0",
    "uuid": "^9.0.0",
    "fs-extra": "^11.1.1",
    "path": "^0.12.7"
  }
}
*/

// server.js
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');
const admin = require('firebase-admin');

// Import document processing utilities
const DocumentProcessor = require('./utils/documentProcessor');
const PDFConverter = require('./utils/pdfConverter');
const PlaceholderExtractor = require('./utils/placeholderExtractor');

const app = express();
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin
admin.initializeApp({
  // Your Firebase config
  storageBucket: 'your-bucket-name.appspot.com'
});

const db = admin.firestore();
const bucket = admin.storage().bucket();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      cb(null, true);
    } else {
      cb(new Error('Only .docx files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// =============== ADMIN ENDPOINTS ===============

// 1. Upload and analyze .docx template
app.post('/api/admin/upload-template', upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Extract placeholders from the document
    const placeholders = await PlaceholderExtractor.extract(req.file.buffer);
    
    if (placeholders.length === 0) {
      return res.status(400).json({ 
        error: 'No placeholders found in document. Please use {{placeholder}} format.' 
      });
    }

    // Generate unique template ID
    const templateId = uuidv4();
    const fileName = `templates/${templateId}/original.docx`;

    // Save to Firebase Storage
    const file = bucket.file(fileName);
    await file.save(req.file.buffer, {
      metadata: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        metadata: {
          templateId: templateId,
          originalName: req.file.originalname,
          uploadDate: new Date().toISOString()
        }
      }
    });

    // Save template metadata to Firestore
    await db.collection('templates').doc(templateId).set({
      id: templateId,
      fileName: req.file.originalname,
      storagePath: fileName,
      placeholders: placeholders,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'pending_configuration'
    });

    res.json({
      success: true,
      templateId: templateId,
      placeholders: placeholders,
      message: 'Template uploaded successfully. Please configure placeholders.'
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload template', details: error.message });
  }
});

// 2. Configure placeholder settings
app.post('/api/admin/configure-placeholders/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const { placeholderConfigs } = req.body;

    // Validate template exists
    const templateDoc = await db.collection('templates').doc(templateId).get();
    if (!templateDoc.exists) {
      return res.status(404).json({ error: 'Template not found' });
    }

    // Update placeholder configurations
    // Structure: { placeholderName: { type, label, required, defaultValue, validation } }
    await db.collection('templates').doc(templateId).update({
      placeholderConfigs: placeholderConfigs,
      status: 'active',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      message: 'Placeholder configurations saved successfully'
    });

  } catch (error) {
    console.error('Configuration error:', error);
    res.status(500).json({ error: 'Failed to configure placeholders' });
  }
});

// =============== USER ENDPOINTS ===============

// 3. Get template information for user
app.get('/api/user/template/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    
    const templateDoc = await db.collection('templates').doc(templateId).get();
    if (!templateDoc.exists) {
      return res.status(404).json({ error: 'Template not found' });
    }

    const template = templateDoc.data();
    
    // Return only necessary info for user form
    res.json({
      templateId: template.id,
      templateName: template.fileName,
      placeholders: template.placeholderConfigs || {},
      fields: Object.keys(template.placeholderConfigs || {}).map(key => ({
        name: key,
        ...template.placeholderConfigs[key]
      }))
    });

  } catch (error) {
    console.error('Get template error:', error);
    res.status(500).json({ error: 'Failed to get template information' });
  }
});

// 4. Process template and generate PDF
app.post('/api/user/generate-document/:templateId', async (req, res) => {
  try {
    const { templateId } = req.params;
    const userData = req.body;

    // Get template from Firestore
    const templateDoc = await db.collection('templates').doc(templateId).get();
    if (!templateDoc.exists) {
      return res.status(404).json({ error: 'Template not found' });
    }

    const template = templateDoc.data();
    
    // Validate user data against placeholder configs
    const validationErrors = validateUserData(userData, template.placeholderConfigs);
    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        errors: validationErrors 
      });
    }

    // Download template from Firebase Storage
    const file = bucket.file(template.storagePath);
    const [templateBuffer] = await file.download();

    // Process the document with user data
    const processedDocBuffer = await DocumentProcessor.fillTemplate(
      templateBuffer, 
      userData
    );

    // Convert to PDF while preserving styles
    const pdfBuffer = await PDFConverter.convertToPDF(processedDocBuffer);

    // Generate unique document ID for tracking
    const documentId = uuidv4();

    // Save generated document metadata
    await db.collection('generated_documents').doc(documentId).set({
      id: documentId,
      templateId: templateId,
      userData: userData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      status: 'completed'
    });

    // Set response headers for PDF download
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="document-${documentId}.pdf"`,
      'Content-Length': pdfBuffer.length
    });

    res.send(pdfBuffer);

  } catch (error) {
    console.error('Generate document error:', error);
    res.status(500).json({ 
      error: 'Failed to generate document', 
      details: error.message 
    });
  }
});

// =============== UTILITY FUNCTIONS ===============

function validateUserData(userData, placeholderConfigs) {
  const errors = [];

  for (const [key, config] of Object.entries(placeholderConfigs || {})) {
    const value = userData[key];

    // Check required fields
    if (config.required && !value) {
      errors.push(`${config.label || key} is required`);
      continue;
    }

    // Type validation
    if (value && config.type) {
      switch (config.type) {
        case 'email':
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            errors.push(`${config.label || key} must be a valid email`);
          }
          break;
        case 'date':
          if (isNaN(Date.parse(value))) {
            errors.push(`${config.label || key} must be a valid date`);
          }
          break;
        case 'number':
          if (isNaN(value)) {
            errors.push(`${config.label || key} must be a number`);
          }
          break;
      }
    }

    // Custom validation regex
    if (value && config.validation) {
      const regex = new RegExp(config.validation);
      if (!regex.test(value)) {
        errors.push(`${config.label || key} format is invalid`);
      }
    }
  }

  return errors;
}

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'FILE_TOO_LARGE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }
  }
  res.status(500).json({ error: 'Something went wrong!', details: error.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// ===============================================
// utils/placeholderExtractor.js
// ===============================================

const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');

class PlaceholderExtractor {
  static async extract(buffer) {
    try {
      const zip = new PizZip(buffer);
      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
        delimiters: {
          start: '{{',
          end: '}}'
        }
      });

      // Get all tags (placeholders) from the document
      const text = doc.getFullText();
      
      // Regular expression to find {{placeholder}} patterns
      const regex = /\{\{([^}]+)\}\}/g;
      const placeholders = [];
      let match;

      while ((match = regex.exec(text)) !== null) {
        const placeholder = match[1].trim();
        if (!placeholders.includes(placeholder)) {
          placeholders.push(placeholder);
        }
      }

      // Also check for more complex placeholder patterns
      const tags = doc.getTags();
      tags.forEach(tag => {
        if (!placeholders.includes(tag)) {
          placeholders.push(tag);
        }
      });

      return placeholders;

    } catch (error) {
      console.error('Placeholder extraction error:', error);
      throw new Error('Failed to extract placeholders from document');
    }
  }
}

module.exports = PlaceholderExtractor;

// ===============================================
// utils/documentProcessor.js
// ===============================================

const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');

class DocumentProcessor {
  static async fillTemplate(templateBuffer, data) {
    try {
      // Load the docx file as binary content
      const zip = new PizZip(templateBuffer);
      
      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
        delimiters: {
          start: '{{',
          end: '}}'
        }
      });

      // Process nested data structures if needed
      const processedData = this.processData(data);

      // Set the template variables
      doc.setData(processedData);

      // Render the document
      doc.render();

      // Get the document as buffer
      const buffer = doc.getZip().generate({
        type: 'nodebuffer',
        compression: 'DEFLATE'
      });

      return buffer;

    } catch (error) {
      console.error('Document processing error:', error);
      throw new Error('Failed to process document template: ' + error.message);
    }
  }

  static processData(data) {
    // Process dates to formatted strings
    const processed = {};
    
    for (const [key, value] of Object.entries(data)) {
      if (value instanceof Date) {
        processed[key] = value.toLocaleDateString();
      } else if (typeof value === 'string' && !isNaN(Date.parse(value)) && key.toLowerCase().includes('date')) {
        processed[key] = new Date(value).toLocaleDateString();
      } else {
        processed[key] = value;
      }
    }

    return processed;
  }
}

module.exports = DocumentProcessor;

// ===============================================
// utils/pdfConverter.js
// ===============================================

const libre = require('libreoffice-convert');
const { promisify } = require('util');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');

// Promisify the convert function
const convertAsync = promisify(libre.convert);

class PDFConverter {
  static async convertToPDF(docxBuffer) {
    let tempDir = null;
    
    try {
      // Create temporary directory
      tempDir = path.join(os.tmpdir(), `doc-convert-${uuidv4()}`);
      await fs.ensureDir(tempDir);
      
      const inputPath = path.join(tempDir, 'input.docx');
      const outputPath = path.join(tempDir, 'output.pdf');

      // Write buffer to temporary file
      await fs.writeFile(inputPath, docxBuffer);

      // LibreOffice conversion options for better style preservation
      const convertOptions = {
        format: 'pdf',
        // Additional options for better formatting
        filter: 'writer_pdf_Export',
        // Preserve styles and formatting
        options: {
          'FilterData': {
            'UseLosslessCompression': false,
            'Quality': 90,
            'ReduceImageResolution': false,
            'MaxImageResolution': 300,
            'SelectPdfVersion': 1, // PDF 1.4
            'ExportFormFields': true,
            'FormsType': 0,
            'ExportNotes': true,
            'ViewPDFAfterExport': false
          }
        }
      };

      // Convert using LibreOffice
      // Note: LibreOffice must be installed on the server
      const pdfBuffer = await convertAsync(docxBuffer, '.pdf', undefined);
      
      // Alternative: If LibreOffice is not available, use puppeteer method
      if (!pdfBuffer) {
        return await this.convertWithPuppeteer(docxBuffer);
      }

      return pdfBuffer;

    } catch (error) {
      console.error('PDF conversion error:', error);
      
      // Fallback to Puppeteer method if LibreOffice fails
      try {
        return await this.convertWithPuppeteer(docxBuffer);
      } catch (puppeteerError) {
        throw new Error('Failed to convert document to PDF: ' + error.message);
      }
      
    } finally {
      // Clean up temporary files
      if (tempDir) {
        await fs.remove(tempDir).catch(console.error);
      }
    }
  }

  // Alternative method using Puppeteer (requires more setup but works cross-platform)
  static async convertWithPuppeteer(docxBuffer) {
    const mammoth = require('mammoth');
    const puppeteer = require('puppeteer');
    
    try {
      // Convert DOCX to HTML while preserving styles
      const result = await mammoth.convertToHtml(
        { buffer: docxBuffer },
        {
          styleMap: [
            "p[style-name='Title'] => h1:fresh",
            "p[style-name='Heading 1'] => h2:fresh",
            "p[style-name='Heading 2'] => h3:fresh",
            "b => strong",
            "i => em",
            "u => u"
          ],
          includeDefaultStyleMap: true,
          convertImage: mammoth.images.imgElement(function(image) {
            return image.read("base64").then(function(imageBuffer) {
              return {
                src: "data:" + image.contentType + ";base64," + imageBuffer
              };
            });
          })
        }
      );

      // Create styled HTML with preserved formatting
      const styledHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            @page {
              size: letter;
              margin: 1in;
            }
            body {
              font-family: 'Times New Roman', Times, serif;
              font-size: 12pt;
              line-height: 1.5;
              color: #000;
              max-width: 8.5in;
              margin: 0 auto;
              padding: 1in;
            }
            h1 { 
              font-size: 18pt; 
              font-weight: bold; 
              margin: 20px 0 10px 0;
              text-align: center;
            }
            h2 { 
              font-size: 14pt; 
              font-weight: bold; 
              margin: 15px 0 8px 0;
            }
            h3 { 
              font-size: 12pt; 
              font-weight: bold; 
              margin: 10px 0 5px 0;
            }
            p { 
              margin: 0 0 10px 0;
              text-align: justify;
            }
            strong { font-weight: bold; }
            em { font-style: italic; }
            u { text-decoration: underline; }
            blockquote {
              margin: 10px 40px;
              padding: 10px;
              border-left: 3px solid #ccc;
            }
            table {
              border-collapse: collapse;
              width: 100%;
              margin: 10px 0;
            }
            th, td {
              border: 1px solid #ddd;
              padding: 8px;
              text-align: left;
            }
            th {
              background-color: #f2f2f2;
              font-weight: bold;
            }
            img {
              max-width: 100%;
              height: auto;
            }
            .page-break {
              page-break-after: always;
            }
            /* Custom styles for preserving document formatting */
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .text-left { text-align: left; }
            .indent { text-indent: 0.5in; }
            .signature-line {
              border-bottom: 1px solid #000;
              width: 200px;
              margin: 30px 0 5px 0;
              display: inline-block;
            }
          </style>
        </head>
        <body>
          ${result.value}
        </body>
        </html>
      `;

      // Launch Puppeteer
      const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const page = await browser.newPage();
      await page.setContent(styledHtml, { waitUntil: 'networkidle0' });
      
      // Generate PDF with print settings
      const pdfBuffer = await page.pdf({
        format: 'Letter',
        printBackground: true,
        displayHeaderFooter: false,
        margin: {
          top: '0.5in',
          bottom: '0.5in',
          left: '0.5in',
          right: '0.5in'
        }
      });

      await browser.close();
      
      return pdfBuffer;

    } catch (error) {
      throw new Error('Puppeteer PDF conversion failed: ' + error.message);
    }
  }
}

module.exports = PDFConverter;