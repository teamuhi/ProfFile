/**
 * Test utility for debugging easy-template-x loops
 * Run this to check if your template and data are compatible
 */

const { TemplateHandler } = require('easy-template-x');
const fs = require('fs');
const path = require('path');

class TemplateDebugger {
  /**
   * Test if a template can be filled with data
   * @param {string} templatePath - Path to DOCX file
   * @param {Object} testData - Test data object
   */
  static async testTemplateFill(templatePath, testData) {
    try {
      console.log('\n' + '='.repeat(80));
      console.log('🧪 TEMPLATE DEBUG TEST');
      console.log('='.repeat(80));

      // Step 1: Read template
      console.log('\n[STEP 1] Reading template file...');
      if (!fs.existsSync(templatePath)) {
        console.error(`❌ Template file not found: ${templatePath}`);
        return;
      }
      const templateBuffer = fs.readFileSync(templatePath);
      console.log(`✅ Template loaded: ${templateBuffer.length} bytes`);

      // Step 2: Extract tags from template
      console.log('\n[STEP 2] Extracting tags from template...');
      const handler = new TemplateHandler();
      const tags = await handler.getTags(templateBuffer);
      console.log('📋 Tags found in template:', tags);
      
      if (!tags || tags.length === 0) {
        console.warn('⚠️  No tags found - template may be empty or syntax is wrong');
      }

      // Step 3: Check data structure
      console.log('\n[STEP 3] Analyzing data structure...');
      console.log('📊 Test data structure:');
      console.log(JSON.stringify(testData, null, 2));

      // Step 4: Match tags with data
      console.log('\n[STEP 4] Matching tags with data...');
      const matchReport = this.matchTagsWithData(tags, testData);
      console.log('📊 Tag-Data Match Report:');
      matchReport.forEach(report => {
        const status = report.found ? '✅' : '❌';
        console.log(`   ${status} ${report.tag} - ${report.message}`);
      });

      // Step 5: Attempt to fill template
      console.log('\n[STEP 5] Attempting to fill template...');
      try {
        const filledBuffer = await handler.process(templateBuffer, testData);
        console.log(`✅ Template filled successfully: ${filledBuffer.length} bytes`);
        
        // Save output for inspection
        const outputPath = templatePath.replace('.docx', '_FILLED_TEST.docx');
        fs.writeFileSync(outputPath, filledBuffer);
        console.log(`📥 Filled template saved to: ${outputPath}`);
      } catch (fillError) {
        console.error('❌ Failed to fill template:', fillError.message);
        console.error('Stack:', fillError.stack);
      }

      console.log('\n' + '='.repeat(80));
    } catch (error) {
      console.error('❌ Debug test failed:', error);
    }
  }

  /**
   * Match template tags with data object
   * @param {Array} tags - Tags from template
   * @param {Object} data - Data object
   * @returns {Array} Match report
   */
  static matchTagsWithData(tags, data) {
    const report = [];
    
    if (!tags || tags.length === 0) {
      return [{ tag: 'N/A', found: false, message: 'No tags in template' }];
    }

    tags.forEach(tag => {
      // Check if tag exists in data
      if (data.hasOwnProperty(tag)) {
        const value = data[tag];
        if (Array.isArray(value)) {
          report.push({
            tag,
            found: true,
            message: `Array with ${value.length} items - Keys: ${Object.keys(value[0] || {}).join(', ')}`
          });
        } else if (typeof value === 'object' && value !== null) {
          report.push({
            tag,
            found: true,
            message: `Object with keys: ${Object.keys(value).join(', ')}`
          });
        } else {
          report.push({
            tag,
            found: true,
            message: `Value: "${value}"`
          });
        }
      } else {
        report.push({
          tag,
          found: false,
          message: `NOT FOUND in data. Available: ${Object.keys(data).join(', ')}`
        });
      }
    });

    return report;
  }

  /**
   * Print detailed debug info
   */
  static printDebugInfo() {
    console.log('\n' + '='.repeat(80));
    console.log('📋 EASY-TEMPLATE-X DEBUG INFO');
    console.log('='.repeat(80));

    console.log('\n✅ CORRECT Examples:\n');
    
    console.log('Example 1: Simple loop');
    console.log('Template: {#Items} {Name} {/Items}');
    console.log('Data: { Items: [{Name: "Item1"}, {Name: "Item2"}] }');
    
    console.log('\nExample 2: Loop with table');
    console.log('Template in Word:');
    console.log('  | Name      | Price    |');
    console.log('  | {#Beers}  |          |');
    console.log('  | {Brand}   | {Price}  |');
    console.log('  | {/Beers}  |          |');
    console.log('Data: { Beers: [{Brand: "Corona", Price: 5}] }');
    
    console.log('\nExample 3: Mixed fields');
    console.log('Template: Department: {Dept} Employees: {#Emp} {Name} {/Emp}');
    console.log('Data: { Dept: "Engineering", Emp: [{Name: "John"}] }');

    console.log('\n❌ WRONG Examples:\n');
    
    console.log('Wrong 1: Data nested too deep');
    console.log('Template: {#Items} {Name} {/Items}');
    console.log('Data: { data: { Items: [{Name: "Item1"}] } }  ← TOO NESTED');
    
    console.log('\nWrong 2: Tag name mismatch');
    console.log('Template: {#Employees} {Name} {/Employees}');
    console.log('Data: { employees: [{Name: "John"}] }  ← lowercase "employees"');
    
    console.log('\nWrong 3: Field name mismatch');
    console.log('Template: {#Items} {Name} {/Items}');
    console.log('Data: { Items: [{name: "Item1"}] }  ← lowercase "name"');

    console.log('\n' + '='.repeat(80) + '\n');
  }
}

// Export for use
module.exports = TemplateDebugger;

// If run directly, print help
if (require.main === module) {
  console.log('📚 Template Debugger Usage:');
  console.log('\nIn your code:');
  console.log('const TemplateDebugger = require("./template-debugger");');
  console.log('\nawait TemplateDebugger.testTemplateFill("template.docx", {');
  console.log('  Items: [{Name: "Item1"}, {Name: "Item2"}]');
  console.log('});');
  
  TemplateDebugger.printDebugInfo();
}
