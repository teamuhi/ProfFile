#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const srcDir = 'src';
const filesToUpdate = [];

// Function to find all .jsx and .js files
function findJsFiles(dir) {
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      findJsFiles(fullPath);
    } else if (file.endsWith('.jsx') || file.endsWith('.js')) {
      filesToUpdate.push(fullPath);
    }
  });
}

findJsFiles(srcDir);

console.log(`Found ${filesToUpdate.length} files to check\n`);

let filesModified = 0;
let replacements = 0;

filesToUpdate.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  const originalContent = content;
  
  // Check if file has hardcoded API URLs
  if (content.includes("import.meta.env.VITE_API_URL") && content.includes('localhost:5000')) {
    // Add import if not present
    if (!content.includes("import { getApiBaseUrl }")) {
      // Find the last import statement
      const importMatches = [...content.matchAll(/import\s+.*\s+from\s+['"][^'"]+['"]/g)];
      if (importMatches.length > 0) {
        const lastImport = importMatches[importMatches.length - 1];
        const insertPosition = lastImport.index + lastImport[0].length;
        const importLine = "\nimport { getApiBaseUrl } from '../utils/apiConfig';";
        content = content.slice(0, insertPosition) + importLine + content.slice(insertPosition);
        console.log(`✓ Added import to: ${file}`);
      }
    }
    
    // Replace const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const regex1 = /const\s+API_BASE_URL\s*=\s*import\.meta\.env\.VITE_API_URL\s*\|\|\s*['"]http:\/\/localhost:5000\/api['"]/g;
    if (regex1.test(content)) {
      content = content.replace(regex1, "const API_BASE_URL = `${getApiBaseUrl()}/api`");
      replacements += (originalContent.match(regex1) || []).length;
      console.log(`✓ Updated API_BASE_URL references in: ${file}`);
    }
    
    // Replace const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const regex2 = /const\s+API_BASE_URL\s*=\s*import\.meta\.env\.VITE_API_URL\s*\|\|\s*['"]http:\/\/localhost:5000['"]/g;
    if (regex2.test(content)) {
      content = content.replace(regex2, "const API_BASE_URL = getApiBaseUrl()");
      replacements += (originalContent.match(regex2) || []).length;
      console.log(`✓ Updated API_BASE_URL references (no /api) in: ${file}`);
    }
    
    // Replace inline usage: ${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/...
    const regex3 = /\$\{import\.meta\.env\.VITE_API_URL\s*\|\|\s*['"]http:\/\/localhost:5000['"]\}\/api\//g;
    if (regex3.test(content)) {
      content = content.replace(regex3, "${getApiBaseUrl()}/api/");
      replacements += (originalContent.match(regex3) || []).length;
      console.log(`✓ Updated inline API URLs in: ${file}`);
    }
    
    // Replace inline usage without /api: ${import.meta.env.VITE_API_URL || 'http://localhost:5000'}
    const regex4 = /\$\{import\.meta\.env\.VITE_API_URL\s*\|\|\s*['"]http:\/\/localhost:5000['"]\}(?!\/api)/g;
    if (regex4.test(content)) {
      content = content.replace(regex4, "${getApiBaseUrl()}");
      replacements += (originalContent.match(regex4) || []).length;
      console.log(`✓ Updated inline API URLs (no /api) in: ${file}`);
    }
    
    // Only write if content actually changed
    if (content !== originalContent) {
      fs.writeFileSync(file, content, 'utf8');
      filesModified++;
    }
  }
});

console.log(`\n✅ Modified ${filesModified} files with ${replacements} total replacements\n`);
