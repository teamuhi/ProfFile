/**
 * Dynamic Table Example - Using improved placeholder detection
 * Demonstrates how to work with looping structures and dynamic content
 */

const PlaceholderExtractor = require('./placeholderExtractor');
const DocumentProcessor = require('./documentProcessor');
const LoopingDataProcessor = require('./loopingDataProcessor');

/**
 * Example 1: Beer Table - Simple looping structure
 * Template structure:
 * {#Beers}
 *   {Brand} | {Price}
 * {/Beers}
 */
async function processBeerTable(templateBuffer, beerData) {
  console.log('\n🍺 === BEER TABLE EXAMPLE ===\n');

  // Step 1: Extract placeholders and detect looping structures
  const extractionResult = await PlaceholderExtractor.extract(templateBuffer);
  console.log('Extracted Result:', JSON.stringify(extractionResult, null, 2));

  // Step 2: Analyze data requirements
  const requirements = PlaceholderExtractor.analyzeDataRequirements(extractionResult);
  console.log('\nData Requirements:', JSON.stringify(requirements, null, 2));

  // Step 3: Transform data for looping
  const transformedData = LoopingDataProcessor.transformForLooping(beerData);
  console.log('\nTransformed Data:', JSON.stringify(transformedData, null, 2));

  // Step 4: Validate data structure
  const validation = LoopingDataProcessor.validateLoopingData(transformedData);
  console.log('\nValidation Result:', validation);

  // Step 5: Fill template with data
  const filledDocument = await DocumentProcessor.fillTemplate(templateBuffer, transformedData);
  return filledDocument;
}

/**
 * Example 2: Dynamic table with row numbering
 * Template structure:
 * {#Beers}
 *   {index}. {Brand} - ${Price}
 * {/Beers}
 */
async function processBeerTableWithRowNumbers(templateBuffer, beerData) {
  console.log('\n🍺 === BEER TABLE WITH ROW NUMBERS ===\n');

  // The LoopingDataProcessor automatically adds 'index' to each item
  const transformedData = LoopingDataProcessor.transformForLooping(beerData);
  
  // Each beer item will have: { Brand, Price, index }
  console.log('Transformed Data with indices:', JSON.stringify(transformedData, null, 2));

  const filledDocument = await DocumentProcessor.fillTemplate(templateBuffer, transformedData);
  return filledDocument;
}

/**
 * Example 3: Multiple looping structures in one document
 * Template structure:
 * === BEERS ===
 * {#Beers}
 *   {Brand}: ${Price}
 * {/Beers}
 * 
 * === WINES ===
 * {#Wines}
 *   {Name}: ${Cost}
 * {/Wines}
 */
async function processMultipleLoops(templateBuffer, combinedData) {
  console.log('\n🍷 === MULTIPLE LOOPING STRUCTURES ===\n');

  // Extract and analyze
  const extractionResult = await PlaceholderExtractor.extract(templateBuffer);
  console.log('Detected Looping Structures:');
  extractionResult.loopingStructures.forEach(loop => {
    console.log(`  - {#${loop.name}} with fields: [${loop.fields.join(', ')}]`);
  });

  // Merge multiple data sources
  const transformedData = LoopingDataProcessor.mergeDataSources(combinedData);
  
  const filledDocument = await DocumentProcessor.fillTemplate(templateBuffer, transformedData);
  return filledDocument;
}

/**
 * Example 4: Nested looping structures
 * Template structure:
 * {#Categories}
 *   Category: {Name}
 *   {#Items}
 *     - {ItemName}: ${ItemPrice}
 *   {/Items}
 * {/Categories}
 */
async function processNestedLoops(templateBuffer, nestedData) {
  console.log('\n📦 === NESTED LOOPING STRUCTURES ===\n');

  // Extract and analyze
  const extractionResult = await PlaceholderExtractor.extract(templateBuffer);
  console.log('Detected Looping Structures:');
  extractionResult.loopingStructures.forEach(loop => {
    console.log(`  - {#${loop.name}} with fields: [${loop.fields.join(', ')}]`);
  });

  // Create nested structure
  const transformedData = LoopingDataProcessor.createNestedStructure(nestedData.Categories, 'Items');
  
  const filledDocument = await DocumentProcessor.fillTemplate(
    templateBuffer,
    { Categories: transformedData }
  );
  return filledDocument;
}

/**
 * Example 5: Table data structure
 * Useful for creating structured table output
 */
async function processBeerTableStructured(templateBuffer, beerData) {
  console.log('\n📊 === STRUCTURED TABLE DATA ===\n');

  // Create table data structure
  const tableData = LoopingDataProcessor.createTableData(
    beerData.Beers,
    ['Brand', 'Price'] // Column names
  );

  console.log('Table Structure:', JSON.stringify(tableData, null, 2));

  // Use the rows array for looping
  const filledDocument = await DocumentProcessor.fillTemplate(
    templateBuffer,
    { Beers: tableData.rows }
  );
  return filledDocument;
}

/**
 * Sample Data - Beer Table
 */
const beerData = {
  Beers: [
    { Brand: 'Carlsberg', Price: 1 },
    { Brand: 'Leaf Blonde', Price: 2 },
    { Brand: 'Weihenstephan', Price: 1.5 }
  ]
};

/**
 * Sample Data - Multiple Beverages
 */
const beverageData = {
  Beers: [
    { Brand: 'Carlsberg', Price: 1 },
    { Brand: 'Leaf Blonde', Price: 2 },
    { Brand: 'Weihenstephan', Price: 1.5 }
  ],
  Wines: [
    { Name: 'Cabernet Sauvignon', Cost: 25 },
    { Name: 'Chardonnay', Cost: 20 },
    { Name: 'Pinot Noir', Cost: 22 }
  ]
};

/**
 * Sample Data - Nested Structure
 */
const nestedBeverageData = {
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
};

/**
 * Placeholder Detection Patterns
 * 
 * The improved PlaceholderExtractor now detects:
 * 
 * 1. Simple Placeholders: {FieldName}
 *    - Matches: {Brand}, {Price}, {Name}
 * 
 * 2. Loop Start: {#ArrayName}
 *    - Matches: {#Beers}, {#Wines}, {#Categories}
 * 
 * 3. Loop End: {/ArrayName}
 *    - Matches: {/Beers}, {/Wines}, {/Categories}
 * 
 * 4. Nested Fields: Fields within loops are automatically extracted
 *    - Within {#Beers}...{/Beers}: {Brand}, {Price}
 *    - Within {#Wines}...{/Wines}: {Name}, {Cost}
 * 
 * 5. Index Field: Automatically available in loops
 *    - {index} gives 0-based row number
 *    - Useful for numbering: {index} + 1 for 1-based numbering
 */

module.exports = {
  processBeerTable,
  processBeerTableWithRowNumbers,
  processMultipleLoops,
  processNestedLoops,
  processBeerTableStructured,
  beerData,
  beverageData,
  nestedBeverageData
};
