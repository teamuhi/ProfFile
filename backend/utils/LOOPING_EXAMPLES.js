/**
 * LOOPING_EXAMPLES.js
 * 
 * Practical examples of using easy-template-x with looping for common scenarios
 * These examples show how to structure data and templates for various use cases
 */

const LoopingDataProcessor = require('./loopingDataProcessor');
const DocumentProcessor = require('./documentProcessor');

// ============================================================================
// EXAMPLE 1: Employee Directory with Departments
// ============================================================================

const employeeDirectoryExample = {
  data: {
    companyName: "Acme Corporation",
    generatedDate: new Date("2024-01-15"),
    departments: [
      {
        name: "Engineering",
        manager: "John Smith",
        budget: "$500,000",
        employees: [
          { name: "Alice Johnson", title: "Senior Developer", salary: "$120,000" },
          { name: "Bob Williams", title: "Developer", salary: "$90,000" },
          { name: "Charlie Brown", title: "Junior Developer", salary: "$70,000" }
        ]
      },
      {
        name: "Sales",
        manager: "Jane Doe",
        budget: "$300,000",
        employees: [
          { name: "Diana Prince", title: "Sales Manager", salary: "$100,000" },
          { name: "Eve Wilson", title: "Sales Rep", salary: "$75,000" }
        ]
      },
      {
        name: "Marketing",
        manager: "Frank Miller",
        budget: "$200,000",
        employees: [
          { name: "Grace Lee", title: "Marketing Manager", salary: "$95,000" }
        ]
      }
    ]
  },

  templateSyntax: `
Company: {companyName}
Generated: {generatedDate}

«{departments}»
═══════════════════════════════════════
Department: {departments.name}
Manager: {departments.manager}
Budget: {departments.budget}

Employees:
«{departments.employees}»
  • {departments.employees.name}
    Title: {departments.employees.title}
    Salary: {departments.employees.salary}
«{/departments.employees}»

«{/departments}»
  `,

  usage: `
const data = employeeDirectoryExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);
  `
};

// ============================================================================
// EXAMPLE 2: Invoice with Line Items
// ============================================================================

const invoiceExample = {
  data: {
    invoiceNumber: "INV-2024-001",
    invoiceDate: new Date("2024-01-15"),
    dueDate: new Date("2024-02-15"),
    
    billTo: {
      name: "John Doe",
      company: "ABC Company",
      address: "123 Main St",
      city: "New York",
      state: "NY",
      zip: "10001"
    },
    
    lineItems: [
      {
        description: "Professional Services - January",
        quantity: 1,
        unitPrice: "$5,000.00",
        total: "$5,000.00"
      },
      {
        description: "Software License (Annual)",
        quantity: 10,
        unitPrice: "$500.00",
        total: "$5,000.00"
      },
      {
        description: "Support and Maintenance",
        quantity: 1,
        unitPrice: "$1,000.00",
        total: "$1,000.00"
      }
    ],
    
    subtotal: "$11,000.00",
    tax: "$1,100.00",
    total: "$12,100.00"
  },

  templateSyntax: `
INVOICE

Invoice #: {invoiceNumber}
Date: {invoiceDate}
Due Date: {dueDate}

Bill To:
{billTo.name}
{billTo.company}
{billTo.address}
{billTo.city}, {billTo.state} {billTo.zip}

─────────────────────────────────────────────────────────
Description                    Qty    Unit Price    Total
─────────────────────────────────────────────────────────
«{lineItems}»
{lineItems.description}        {lineItems.quantity}      {lineItems.unitPrice}      {lineItems.total}
«{/lineItems}»
─────────────────────────────────────────────────────────

Subtotal:                                        {subtotal}
Tax (10%):                                       {tax}
─────────────────────────────────────────────────────────
TOTAL:                                           {total}
  `,

  usage: `
const data = invoiceExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);
  `
};

// ============================================================================
// EXAMPLE 3: Course Schedule with Sessions
// ============================================================================

const courseScheduleExample = {
  data: {
    courseCode: "CS-101",
    courseName: "Introduction to Computer Science",
    instructor: "Dr. Sarah Johnson",
    semester: "Spring 2024",
    
    sessions: [
      {
        week: 1,
        date: new Date("2024-01-08"),
        topic: "Course Overview & Fundamentals",
        readings: [
          "Chapter 1: Introduction",
          "Chapter 2: Basic Concepts"
        ],
        assignments: [
          "Read chapters 1-2",
          "Complete quiz 1"
        ]
      },
      {
        week: 2,
        date: new Date("2024-01-15"),
        topic: "Variables and Data Types",
        readings: [
          "Chapter 3: Variables",
          "Chapter 4: Data Types"
        ],
        assignments: [
          "Read chapters 3-4",
          "Complete assignment 1"
        ]
      },
      {
        week: 3,
        date: new Date("2024-01-22"),
        topic: "Control Flow",
        readings: [
          "Chapter 5: If Statements",
          "Chapter 6: Loops"
        ],
        assignments: [
          "Read chapters 5-6",
          "Complete assignment 2"
        ]
      }
    ]
  },

  templateSyntax: `
COURSE SCHEDULE

Course: {courseCode} - {courseName}
Instructor: {instructor}
Semester: {semester}

«{sessions}»
─────────────────────────────────────────────────────────
Week {sessions.week} - {sessions.date}
Topic: {sessions.topic}

Readings:
«{sessions.readings}»
  • {sessions.readings}
«{/sessions.readings}»

Assignments:
«{sessions.assignments}»
  ☐ {sessions.assignments}
«{/sessions.assignments}»

«{/sessions}»
  `,

  usage: `
const data = courseScheduleExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);
  `
};

// ============================================================================
// EXAMPLE 4: Project Report with Tasks and Subtasks
// ============================================================================

const projectReportExample = {
  data: {
    projectName: "Website Redesign",
    projectManager: "Alice Chen",
    startDate: new Date("2024-01-01"),
    endDate: new Date("2024-03-31"),
    status: "In Progress",
    
    phases: [
      {
        phaseName: "Design",
        status: "Completed",
        completionDate: new Date("2024-01-31"),
        tasks: [
          { taskName: "Wireframes", assignee: "Bob Smith", status: "Completed" },
          { taskName: "Visual Design", assignee: "Carol White", status: "Completed" },
          { taskName: "Prototype", assignee: "Bob Smith", status: "Completed" }
        ]
      },
      {
        phaseName: "Development",
        status: "In Progress",
        completionDate: new Date("2024-02-28"),
        tasks: [
          { taskName: "Frontend Setup", assignee: "David Lee", status: "Completed" },
          { taskName: "Backend API", assignee: "Eve Johnson", status: "In Progress" },
          { taskName: "Database", assignee: "Frank Miller", status: "Pending" }
        ]
      },
      {
        phaseName: "Testing",
        status: "Pending",
        completionDate: new Date("2024-03-15"),
        tasks: [
          { taskName: "Unit Tests", assignee: "Grace Park", status: "Pending" },
          { taskName: "Integration Tests", assignee: "Henry Zhang", status: "Pending" }
        ]
      }
    ]
  },

  templateSyntax: `
PROJECT REPORT

Project: {projectName}
Manager: {projectManager}
Duration: {startDate} to {endDate}
Status: {status}

«{phases}»
═══════════════════════════════════════════════════════
Phase: {phases.phaseName}
Status: {phases.status}
Target Completion: {phases.completionDate}

Tasks:
«{phases.tasks}»
  [{phases.tasks.status}] {phases.tasks.taskName}
           Assigned to: {phases.tasks.assignee}
«{/phases.tasks}»

«{/phases}»
  `,

  usage: `
const data = projectReportExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);
  `
};

// ============================================================================
// EXAMPLE 5: Student Transcript with Grades
// ============================================================================

const transcriptExample = {
  data: {
    studentName: "John Doe",
    studentID: "STU-2024-001",
    major: "Computer Science",
    graduationDate: new Date("2025-05-15"),
    
    semesters: [
      {
        semesterName: "Fall 2023",
        semesterGPA: "3.8",
        courses: [
          { courseCode: "CS-101", courseName: "Intro to CS", credits: 3, grade: "A" },
          { courseCode: "MATH-201", courseName: "Calculus I", credits: 4, grade: "A-" },
          { courseCode: "ENG-101", courseName: "English Composition", credits: 3, grade: "B+" }
        ]
      },
      {
        semesterName: "Spring 2024",
        semesterGPA: "3.9",
        courses: [
          { courseCode: "CS-201", courseName: "Data Structures", credits: 3, grade: "A" },
          { courseCode: "MATH-202", courseName: "Calculus II", credits: 4, grade: "A" },
          { courseCode: "PHY-101", courseName: "Physics I", credits: 4, grade: "A-" }
        ]
      }
    ],
    
    cumulativeGPA: "3.85"
  },

  templateSyntax: `
ACADEMIC TRANSCRIPT

Student: {studentName}
ID: {studentID}
Major: {major}
Expected Graduation: {graduationDate}

«{semesters}»
─────────────────────────────────────────────────────────
{semesters.semesterName} - GPA: {semesters.semesterGPA}

Course Code    Course Name                    Credits    Grade
─────────────────────────────────────────────────────────
«{semesters.courses}»
{semesters.courses.courseCode}        {semesters.courses.courseName}        {semesters.courses.credits}          {semesters.courses.grade}
«{/semesters.courses}»

«{/semesters}»

Cumulative GPA: {cumulativeGPA}
  `,

  usage: `
const data = transcriptExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);
  `
};

// ============================================================================
// HELPER FUNCTION: Generate Sample Data
// ============================================================================

function generateSampleData(exampleType) {
  const examples = {
    'employee-directory': employeeDirectoryExample,
    'invoice': invoiceExample,
    'course-schedule': courseScheduleExample,
    'project-report': projectReportExample,
    'transcript': transcriptExample
  };

  return examples[exampleType] || null;
}

// ============================================================================
// HELPER FUNCTION: Validate and Transform
// ============================================================================

async function processExample(exampleType, templateBuffer) {
  const example = generateSampleData(exampleType);
  
  if (!example) {
    throw new Error(`Unknown example type: ${exampleType}`);
  }

  // Transform data
  const transformed = LoopingDataProcessor.transformForLooping(example.data);

  // Validate
  const validation = LoopingDataProcessor.validateLoopingData(transformed);
  if (!validation.isValid) {
    console.warn('Validation warnings:', validation.issues);
  }

  // Process template
  const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);

  return result;
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
  employeeDirectoryExample,
  invoiceExample,
  courseScheduleExample,
  projectReportExample,
  transcriptExample,
  generateSampleData,
  processExample
};

// ============================================================================
// USAGE EXAMPLES
// ============================================================================

/*
// Example 1: Use in your code
const examples = require('./LOOPING_EXAMPLES');
const data = examples.employeeDirectoryExample.data;
const transformed = LoopingDataProcessor.transformForLooping(data);
const result = await DocumentProcessor.fillTemplate(templateBuffer, transformed);

// Example 2: Process with validation
const result = await examples.processExample('invoice', templateBuffer);

// Example 3: Get example data
const invoiceData = examples.generateSampleData('invoice').data;

// Example 4: Create custom data based on example structure
const customData = {
  ...examples.employeeDirectoryExample.data,
  companyName: "My Company"
};
*/
