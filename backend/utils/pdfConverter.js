const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { randomUUID } = require('crypto');

// Promisify exec
const execAsync = promisify(exec);

class PDFConverter {
  /**
   * Get LibreOffice/soffice path based on operating system
   * @returns {string} Path to soffice executable
   */
  static getLibreOfficePath() {
    const platform = os.platform();
    
    if (platform === 'win32') {
      // Windows paths
      const possiblePaths = [
        'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
        'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
        process.env.LIBREOFFICE_PATH
      ];
      
      for (const path of possiblePaths) {
        if (path && fs.existsSync(path)) {
          return path;
        }
      }
      return 'soffice'; // Fallback to PATH
    } else if (platform === 'darwin') {
      // macOS paths
      const possiblePaths = [
        '/Applications/LibreOffice.app/Contents/MacOS/soffice',
        process.env.LIBREOFFICE_PATH
      ];
      
      for (const path of possiblePaths) {
        if (path && fs.existsSync(path)) {
          return path;
        }
      }
      return 'soffice'; // Fallback to PATH
    } else {
      // Linux paths
      const possiblePaths = [
        '/usr/bin/libreoffice',
        '/usr/bin/soffice',
        '/usr/local/bin/libreoffice',
        '/usr/local/bin/soffice',
        '/opt/libreoffice/program/soffice',
        process.env.LIBREOFFICE_PATH
      ];
      
      for (const path of possiblePaths) {
        if (path && fs.existsSync(path)) {
          return path;
        }
      }
      return 'libreoffice'; // Fallback to PATH
    }
  }

  static async convertToPDF(docxBuffer) {
    let tempDir = null;
    
    try {
      console.log('🔄 Converting DOCX to PDF using LibreOffice for maximum style preservation...');
      
      // Create temporary directory
      tempDir = path.join(os.tmpdir(), `doc-convert-${randomUUID()}`);
      await fs.ensureDir(tempDir);
      
      const inputPath = path.join(tempDir, 'input.docx');
      const outputPath = path.join(tempDir, 'output.pdf');

      // Write buffer to temporary file
      await fs.writeFile(inputPath, docxBuffer);

      // Get LibreOffice path for current platform
      const sofficePath = this.getLibreOfficePath();
      console.log('📍 Using LibreOffice at:', sofficePath);
      
      // Build command with proper quoting for cross-platform compatibility
      const command = os.platform() === 'win32'
        ? `"${sofficePath}" --headless --convert-to pdf --outdir "${tempDir}" "${inputPath}"`
        : `${sofficePath} --headless --convert-to pdf --outdir "${tempDir}" "${inputPath}"`;
      
      console.log('🔄 Executing LibreOffice command...');
      console.log('Command:', command);
      
      try {
        const { stdout, stderr } = await execAsync(command, {
          timeout: 60000, // 60 second timeout
          maxBuffer: 10 * 1024 * 1024 // 10MB buffer
        });
        console.log('LibreOffice stdout:', stdout);
        if (stderr) console.log('LibreOffice stderr:', stderr);
      } catch (execError) {
        console.log('LibreOffice exec error:', execError.message);
        throw execError;
      }
      
      // Check if PDF was created (LibreOffice might name it differently)
      const possiblePaths = [
        path.join(tempDir, 'input.pdf'),
        path.join(tempDir, 'output.pdf'),
        path.join(tempDir, path.basename(inputPath, '.docx') + '.pdf')
      ];
      
      let pdfPath = null;
      for (const possiblePath of possiblePaths) {
        if (await fs.pathExists(possiblePath)) {
          pdfPath = possiblePath;
          break;
        }
      }
      
      if (pdfPath) {
        const pdfBuffer = await fs.readFile(pdfPath);
        console.log('✅ PDF conversion successful using LibreOffice');
        return pdfBuffer;
      } else {
        console.log('Available files in temp dir:', await fs.readdir(tempDir));
        throw new Error('PDF file was not created');
      }

    } catch (error) {
      console.warn('⚠️ LibreOffice conversion failed, falling back to Puppeteer:', error.message);
      return await this.convertWithPuppeteer(docxBuffer);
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
