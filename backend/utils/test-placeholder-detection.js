/**
 * Test Suite for Improved Placeholder Detection
 * Tests looping structure detection and data transformation
 */

const PlaceholderExtractor = require('./placeholderExtractor');
const LoopingDataProcessor = require('./loopingDataProcessor');

/**
 * Mock DOCX content for testing
 * In real scenarios, this would be extracted from actual DOCX files
 */
const mockTemplateContent = {
  simpleTable: `
    Name: {Name}
    Email: {Email}
  `,
  
  beerTable: `
    {#Beers}
      {Brand} - ${Price}
    {/Beers}
  `,
  
  beerTableWithIndex: `
    {#Beers}
      {index}. {Brand} - ${Price}
    {/Beers}
  `,
  
  multipleLoops: `
    === BEERS ===
    {#Beers}
      {Brand}: ${Price}
    {/Beers}
    
    === WINES ===
    {#Wines}
      {Name}: ${Cost}
    {/Wines}
  `,
  
  nestedLoops: `
    {#Categories}
      Category: {Name}
      {#Items}
        - {ItemName}: ${ItemPrice}
      {/Items}
    {/Categories}
  `
};

/**
 * Test Data
 */
const testData = {
  simple: {
    Name: 'John Doe',
    Email: 'john@example.com'
  },
  
  beers: {
    Beers: [
      { Brand: 'Carlsberg', Price: 1 },
      { Brand: 'Leaf Blonde', Price: 2 },
      { Brand: 'Weihenstephan', Price: 1.5 }
    ]
  },
  
  beverages: {
    Beers: [
      { Brand: 'Carlsberg', Price: 1 },
      { Brand: 'Leaf Blonde', Price: 2 }
    ],
    Wines: [
      { Name: 'Cabernet Sauvignon', Cost: 25 },
      { Name: 'Chardonnay', Cost: 20 }
    ]
  },
  
  nested: {
    Categories: [
      {
        Name: 'Beers',
        Items: [
          { ItemName: 'Carlsberg', ItemPrice: 1 },
          { ItemName: 'Leaf Blonde', ItemPrice: 2 }
        ]
      },
      {
        Name: 'Wines',
        Items: [
          { ItemName: 'Cabernet Sauvignon', ItemPrice: 25 },
          { ItemName: 'Chardonnay', ItemPrice: 20 }
        ]
      }
    ]
  }
};

/**
 * Test 1: Simple Placeholder Extraction
 */
function testSimplePlaceholders() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 1: Simple Placeholder Extraction');
  console.log('='.repeat(60));
  
  const content = mockTemplateContent.simpleTable;
  console.log('Template:', content);
  
  // Simulate extraction (in real scenario, this would parse DOCX)
  const simpleRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  const placeholders = [];
  let match;
  
  while ((match = simpleRegex.exec(content)) !== null) {
    const placeholder = match[1].trim();
    if (!placeholders.includes(placeholder)) {
      placeholders.push(placeholder);
    }
  }
  
  console.log('\n✅ Extracted Placeholders:', placeholders);
  console.log('Expected: ["Name", "Email"]');
  console.log('Match:', JSON.stringify(placeholders) === JSON.stringify(['Name', 'Email']) ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 2: Loop Structure Detection
 */
function testLoopDetection() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 2: Loop Structure Detection');
  console.log('='.repeat(60));
  
  const content = mockTemplateContent.beerTable;
  console.log('Template:', content);
  
  // Detect loop starts
  const loopStartRegex = /\{#([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  const loopEndRegex = /\{\/([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  
  const loopStarts = new Map();
  let match;
  
  while ((match = loopStartRegex.exec(content)) !== null) {
    loopStarts.set(match[1].trim(), match.index);
  }
  
  const detectedLoops = [];
  while ((match = loopEndRegex.exec(content)) !== null) {
    const loopName = match[1].trim();
    if (loopStarts.has(loopName)) {
      const startIdx = loopStarts.get(loopName);
      const endIdx = match.index;
      const loopContent = content.substring(startIdx, endIdx);
      
      // Extract fields
      const fieldRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
      const fields = [];
      let fieldMatch;
      
      while ((fieldMatch = fieldRegex.exec(loopContent)) !== null) {
        const field = fieldMatch[1].trim();
        if (field !== loopName && !field.startsWith('#') && !field.startsWith('/') && !fields.includes(field)) {
          fields.push(field);
        }
      }
      
      detectedLoops.push({
        name: loopName,
        fields: fields
      });
    }
  }
  
  console.log('\n✅ Detected Loops:', JSON.stringify(detectedLoops, null, 2));
  console.log('Expected: [{ name: "Beers", fields: ["Brand", "Price"] }]');
  console.log('Match:', detectedLoops.length === 1 && detectedLoops[0].name === 'Beers' ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 3: Multiple Loop Detection
 */
function testMultipleLoops() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 3: Multiple Loop Detection');
  console.log('='.repeat(60));
  
  const content = mockTemplateContent.multipleLoops;
  console.log('Template:', content);
  
  const loopStartRegex = /\{#([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  const loopEndRegex = /\{\/([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
  
  const loopStarts = new Map();
  let match;
  
  while ((match = loopStartRegex.exec(content)) !== null) {
    loopStarts.set(match[1].trim(), match.index);
  }
  
  const detectedLoops = [];
  while ((match = loopEndRegex.exec(content)) !== null) {
    const loopName = match[1].trim();
    if (loopStarts.has(loopName)) {
      const startIdx = loopStarts.get(loopName);
      const endIdx = match.index;
      const loopContent = content.substring(startIdx, endIdx);
      
      const fieldRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
      const fields = [];
      let fieldMatch;
      
      while ((fieldMatch = fieldRegex.exec(loopContent)) !== null) {
        const field = fieldMatch[1].trim();
        if (field !== loopName && !field.startsWith('#') && !field.startsWith('/') && !fields.includes(field)) {
          fields.push(field);
        }
      }
      
      detectedLoops.push({
        name: loopName,
        fields: fields
      });
    }
  }
  
  console.log('\n✅ Detected Loops:', JSON.stringify(detectedLoops, null, 2));
  console.log('Expected: 2 loops (Beers and Wines)');
  console.log('Match:', detectedLoops.length === 2 ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 4: Data Transformation
 */
function testDataTransformation() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 4: Data Transformation');
  console.log('='.repeat(60));
  
  const inputData = testData.beers;
  console.log('Input Data:', JSON.stringify(inputData, null, 2));
  
  const transformed = LoopingDataProcessor.transformForLooping(inputData);
  console.log('\n✅ Transformed Data:', JSON.stringify(transformed, null, 2));
  
  // Verify index was added
  const hasIndex = transformed.Beers.every((item, idx) => item.index === idx);
  console.log('Index Added:', hasIndex ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 5: Data Validation
 */
function testDataValidation() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 5: Data Validation');
  console.log('='.repeat(60));
  
  // Valid data
  console.log('\n--- Valid Data ---');
  const validData = testData.beers;
  const validationResult = LoopingDataProcessor.validateLoopingData(validData);
  console.log('Validation Result:', validationResult);
  console.log('Status:', validationResult.isValid ? '✅ PASS' : '❌ FAIL');
  
  // Invalid data - empty array
  console.log('\n--- Invalid Data (Empty Array) ---');
  const invalidData1 = { Beers: [] };
  const validationResult1 = LoopingDataProcessor.validateLoopingData(invalidData1);
  console.log('Validation Result:', validationResult1);
  console.log('Status:', !validationResult1.isValid ? '✅ PASS' : '❌ FAIL');
  
  // Invalid data - null value
  console.log('\n--- Invalid Data (Null Value) ---');
  const invalidData2 = { Beers: null };
  const validationResult2 = LoopingDataProcessor.validateLoopingData(invalidData2);
  console.log('Validation Result:', validationResult2);
  console.log('Status:', !validationResult2.isValid ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 6: Table Data Structure
 */
function testTableDataStructure() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 6: Table Data Structure');
  console.log('='.repeat(60));
  
  const rows = testData.beers.Beers;
  const tableData = LoopingDataProcessor.createTableData(rows, ['Brand', 'Price']);
  
  console.log('Table Data:', JSON.stringify(tableData, null, 2));
  
  const hasRequiredFields = tableData.rows && tableData.columnNames && tableData.rowCount;
  console.log('Status:', hasRequiredFields ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 7: Nested Structure
 */
function testNestedStructure() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 7: Nested Structure');
  console.log('='.repeat(60));
  
  const nestedData = testData.nested;
  const transformed = LoopingDataProcessor.createNestedStructure(nestedData.Categories, 'Items');
  
  console.log('Nested Structure:', JSON.stringify(transformed, null, 2));
  
  const hasNestedItems = transformed.every(cat => Array.isArray(cat.Items));
  console.log('Status:', hasNestedItems ? '✅ PASS' : '❌ FAIL');
}

/**
 * Test 8: Merge Data Sources
 */
function testMergeDataSources() {
  console.log('\n' + '='.repeat(60));
  console.log('TEST 8: Merge Data Sources');
  console.log('='.repeat(60));
  
  const source1 = { Beers: testData.beers.Beers };
  const source2 = { Wines: testData.beverages.Wines };
  
  const merged = LoopingDataProcessor.mergeDataSources(source1, source2);
  
  console.log('Merged Data:', JSON.stringify(merged, null, 2));
  
  const hasBothArrays = merged.Beers && merged.Wines;
  console.log('Status:', hasBothArrays ? '✅ PASS' : '❌ FAIL');
}

/**
 * Run All Tests
 */
function runAllTests() {
  console.log('\n' + '█'.repeat(60));
  console.log('PLACEHOLDER DETECTION TEST SUITE');
  console.log('█'.repeat(60));
  
  try {
    testSimplePlaceholders();
    testLoopDetection();
    testMultipleLoops();
    testDataTransformation();
    testDataValidation();
    testTableDataStructure();
    testNestedStructure();
    testMergeDataSources();
    
    console.log('\n' + '█'.repeat(60));
    console.log('ALL TESTS COMPLETED');
    console.log('█'.repeat(60) + '\n');
  } catch (error) {
    console.error('❌ Test Error:', error);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  runAllTests,
  testSimplePlaceholders,
  testLoopDetection,
  testMultipleLoops,
  testDataTransformation,
  testDataValidation,
  testTableDataStructure,
  testNestedStructure,
  testMergeDataSources,
  mockTemplateContent,
  testData
};
