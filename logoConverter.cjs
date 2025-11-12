const fs = require('fs');
const path = require('path');

try {
  const logoPath = path.join(__dirname, 'src', 'assets', 'bulsulogo.png');
  console.log('🔍 Looking for logo at:', logoPath);
  
  if (fs.existsSync(logoPath)) {
    const logoBuffer = fs.readFileSync(logoPath);
    const base64Logo = logoBuffer.toString('base64');
    const dataUri = 'data:image/png;base64,' + base64Logo;
    
    console.log('✅ Logo converted to base64');
    console.log('📊 Size:', logoBuffer.length, 'bytes');
    console.log('🔗 Data URI length:', dataUri.length);
    
    // Save the data URI to a file for easy copy-paste
    fs.writeFileSync('./logo-base64.txt', dataUri);
    console.log('💾 Base64 data URI saved to logo-base64.txt');
    
    // Show first 100 characters
    console.log('📝 Data URI preview:', dataUri.substring(0, 100) + '...');
    
  } else {
    console.log('❌ Logo file not found at:', logoPath);
    console.log('📁 Available files in assets:');
    const assetsPath = path.join(__dirname, 'src', 'assets');
    if (fs.existsSync(assetsPath)) {
      const files = fs.readdirSync(assetsPath);
      files.forEach(file => console.log('  -', file));
    }
  }
} catch (error) {
  console.error('❌ Error:', error.message);
}
