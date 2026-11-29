/**
 * Pure validation and formatting helpers for groups and members.
 */

export const GROUP_NAME_MAX_LENGTH = 60;
export const GROUP_DESCRIPTION_MAX_LENGTH = 200;
export const MEMBER_NAME_MAX_LENGTH = 40;

/**
 * Validates group creation or edit inputs.
 * @param {{ name?: string, description?: string }} input
 * @returns {{ valid: boolean, errors: { name?: string, description?: string }, values: { name: string, description: string } }}
 */
export function validateGroupInput({ name = '', description = '' } = {}) {
  const trimmedName = String(name).trim();
  const trimmedDescription = String(description).trim();
  const errors = {};

  if (!trimmedName) {
    errors.name = 'Group name is required.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Group name must be at least 2 characters.';
  } else if (trimmedName.length > GROUP_NAME_MAX_LENGTH) {
    errors.name = `Group name must be ${GROUP_NAME_MAX_LENGTH} characters or less.`;
  }

  if (trimmedDescription.length > GROUP_DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be ${GROUP_DESCRIPTION_MAX_LENGTH} characters or less.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: {
      name: trimmedName,
      description: trimmedDescription,
    },
  };
}

/**
 * Validates a member name against length and duplicate rules.
 * @param {string} name
 * @param {Array<{ id: string, name: string }>} existingMembers
 * @param {string|null} excludeMemberId
 * @returns {{ valid: boolean, error: string|null, value: string }}
 */
export function validateMemberName(
  name = '',
  existingMembers = [],
  excludeMemberId = null
) {
  const trimmed = String(name).trim();

  if (!trimmed) {
    return { valid: false, error: 'Member name is required.', value: '' };
  }

  if (trimmed.length > MEMBER_NAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `Member name must be ${MEMBER_NAME_MAX_LENGTH} characters or less.`,
      value: trimmed,
    };
  }

  const normalized = trimmed.toLowerCase();
  const isDuplicate = existingMembers.some(
    (m) => m.id !== excludeMemberId && m.name.trim().toLowerCase() === normalized
  );

  if (isDuplicate) {
    return {
      valid: false,
      error: 'A member with this name already exists in the group.',
      value: trimmed,
    };
  }

  return { valid: true, error: null, value: trimmed };
}

/**
 * Generates a 2-character uppercase badge from a group name.
 * @param {string} name
 * @returns {string}
 */
export function getGroupBadge(name = '') {
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'GR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
