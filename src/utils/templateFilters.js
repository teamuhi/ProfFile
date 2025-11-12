/**
 * Template Filtering and Sorting Utilities
 * Provides functions for advanced filtering and sorting of templates
 */

/**
 * Filter options enum
 */
export const FILTER_OPTIONS = {
  STATUS: 'status',
  CATEGORY: 'category',
  CREATION_DATE: 'creationDate',
  LAST_MODIFIED: 'lastModified',
  HAS_TABLE_GROUPS: 'hasTableGroups',
  PLACEHOLDER_COUNT: 'placeholderCount'
};

/**
 * Sort options enum
 */
export const SORT_OPTIONS = {
  NAME_ASC: 'name_asc',
  NAME_DESC: 'name_desc',
  CREATED_NEWEST: 'created_newest',
  CREATED_OLDEST: 'created_oldest',
  MODIFIED_NEWEST: 'modified_newest',
  MODIFIED_OLDEST: 'modified_oldest',
  PLACEHOLDERS_MOST: 'placeholders_most',
  PLACEHOLDERS_LEAST: 'placeholders_least'
};

/**
 * Count input placeholders in a template
 * @param {Object} placeholders - Template placeholders object (map structure)
 * @returns {number} Count of input type placeholders
 */
export const countInputPlaceholders = (placeholders) => {
  if (!placeholders || typeof placeholders !== 'object') {
    return 0;
  }
  return Object.keys(placeholders).filter(
    key => placeholders[key].type === 'input'
  ).length;
};

/**
 * Check if template has table groups
 * @param {Object} tableGroups - Template table groups object
 * @returns {boolean} True if template has table groups
 */
export const hasTableGroups = (tableGroups) => {
  if (!tableGroups || typeof tableGroups !== 'object') {
    return false;
  }
  return Object.keys(tableGroups).length > 0;
};

/**
 * Get template status
 * @param {Object} template - Template object
 * @returns {string} Status string
 */
export const getTemplateStatus = (template) => {
  if (template.isActive) return 'active';
  if (template.status === 'archived') return 'archived';
  if (template.status === 'validated') return 'draft';
  return 'inactive';
};

/**
 * Filter templates by multiple criteria
 * @param {Array} templates - Array of templates
 * @param {Object} filterCriteria - Filter criteria object
 * @returns {Array} Filtered templates
 */
export const filterTemplates = (templates, filterCriteria = {}) => {
  let filtered = [...templates];

  // Filter by status
  if (filterCriteria.status && filterCriteria.status !== 'all') {
    filtered = filtered.filter(template => {
      const status = getTemplateStatus(template);
      return status === filterCriteria.status;
    });
  }

  // Filter by category
  if (filterCriteria.category && filterCriteria.category !== '') {
    filtered = filtered.filter(template => template.category === filterCriteria.category);
  }

  // Filter by search term
  if (filterCriteria.searchTerm && filterCriteria.searchTerm.trim()) {
    const searchLower = filterCriteria.searchTerm.toLowerCase();
    filtered = filtered.filter(template =>
      template.name?.toLowerCase().includes(searchLower) ||
      template.description?.toLowerCase().includes(searchLower)
    );
  }

  // Filter by has table groups
  if (filterCriteria.hasTableGroups !== undefined && filterCriteria.hasTableGroups !== null) {
    filtered = filtered.filter(template => {
      const has = hasTableGroups(template.tableGroups);
      return filterCriteria.hasTableGroups ? has : !has;
    });
  }

  // Filter by placeholder count range
  if (filterCriteria.minPlaceholders !== undefined || filterCriteria.maxPlaceholders !== undefined) {
    filtered = filtered.filter(template => {
      const count = countInputPlaceholders(template.placeholders);
      const min = filterCriteria.minPlaceholders ?? 0;
      const max = filterCriteria.maxPlaceholders ?? Infinity;
      return count >= min && count <= max;
    });
  }

  // Filter by creation date range
  if (filterCriteria.createdAfter || filterCriteria.createdBefore) {
    filtered = filtered.filter(template => {
      if (!template.createdAt) return true;
      
      const createdTime = template.createdAt.toMillis?.() || template.createdAt;
      const after = filterCriteria.createdAfter?.getTime?.() || filterCriteria.createdAfter;
      const before = filterCriteria.createdBefore?.getTime?.() || filterCriteria.createdBefore;
      
      if (after && createdTime < after) return false;
      if (before && createdTime > before) return false;
      return true;
    });
  }

  return filtered;
};

/**
 * Sort templates by specified option
 * @param {Array} templates - Array of templates
 * @param {string} sortOption - Sort option from SORT_OPTIONS
 * @returns {Array} Sorted templates
 */
export const sortTemplates = (templates, sortOption = SORT_OPTIONS.NAME_ASC) => {
  const sorted = [...templates];

  switch (sortOption) {
    case SORT_OPTIONS.NAME_ASC:
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      break;

    case SORT_OPTIONS.NAME_DESC:
      sorted.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
      break;

    case SORT_OPTIONS.CREATED_NEWEST:
      sorted.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || a.createdAt || 0;
        const timeB = b.createdAt?.toMillis?.() || b.createdAt || 0;
        return timeB - timeA;
      });
      break;

    case SORT_OPTIONS.CREATED_OLDEST:
      sorted.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || a.createdAt || 0;
        const timeB = b.createdAt?.toMillis?.() || b.createdAt || 0;
        return timeA - timeB;
      });
      break;

    case SORT_OPTIONS.MODIFIED_NEWEST:
      sorted.sort((a, b) => {
        const timeA = a.updatedAt?.toMillis?.() || a.updatedAt || 0;
        const timeB = b.updatedAt?.toMillis?.() || b.updatedAt || 0;
        return timeB - timeA;
      });
      break;

    case SORT_OPTIONS.MODIFIED_OLDEST:
      sorted.sort((a, b) => {
        const timeA = a.updatedAt?.toMillis?.() || a.updatedAt || 0;
        const timeB = b.updatedAt?.toMillis?.() || b.updatedAt || 0;
        return timeA - timeB;
      });
      break;

    case SORT_OPTIONS.PLACEHOLDERS_MOST:
      sorted.sort((a, b) => {
        const countA = countInputPlaceholders(a.placeholders);
        const countB = countInputPlaceholders(b.placeholders);
        return countB - countA;
      });
      break;

    case SORT_OPTIONS.PLACEHOLDERS_LEAST:
      sorted.sort((a, b) => {
        const countA = countInputPlaceholders(a.placeholders);
        const countB = countInputPlaceholders(b.placeholders);
        return countA - countB;
      });
      break;

    default:
      // Default sort by name ascending
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }

  return sorted;
};

/**
 * Get label for sort option
 * @param {string} sortOption - Sort option
 * @returns {string} Display label
 */
export const getSortLabel = (sortOption) => {
  const labels = {
    [SORT_OPTIONS.NAME_ASC]: 'Name (A-Z)',
    [SORT_OPTIONS.NAME_DESC]: 'Name (Z-A)',
    [SORT_OPTIONS.CREATED_NEWEST]: 'Recently Created',
    [SORT_OPTIONS.CREATED_OLDEST]: 'Oldest Created',
    [SORT_OPTIONS.MODIFIED_NEWEST]: 'Recently Modified',
    [SORT_OPTIONS.MODIFIED_OLDEST]: 'Oldest Modified',
    [SORT_OPTIONS.PLACEHOLDERS_MOST]: 'Most Fields',
    [SORT_OPTIONS.PLACEHOLDERS_LEAST]: 'Least Fields'
  };
  return labels[sortOption] || 'Sort';
};

/**
 * Get label for status
 * @param {string} status - Status value
 * @returns {string} Display label
 */
export const getStatusLabel = (status) => {
  const labels = {
    'active': 'Active',
    'inactive': 'Inactive',
    'draft': 'Draft',
    'archived': 'Archived',
    'all': 'All Statuses'
  };
  return labels[status] || status;
};

/**
 * Apply all filters and sorting
 * @param {Array} templates - Original templates array
 * @param {Object} filterCriteria - Filter criteria
 * @param {string} sortOption - Sort option
 * @returns {Array} Filtered and sorted templates
 */
export const applyFiltersAndSort = (templates, filterCriteria = {}, sortOption = SORT_OPTIONS.NAME_ASC) => {
  const filtered = filterTemplates(templates, filterCriteria);
  const sorted = sortTemplates(filtered, sortOption);
  return sorted;
};
