import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function encodeBase64Url(bytes) {
  let token = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    token += BASE64URL_ALPHABET[b0 >> 2];
    token += BASE64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    token += BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)];
    token += BASE64URL_ALPHABET[b2 & 0x3f];
  }
  return token;
}

/**
 * Generates a cryptographically secure, URL-safe invitation token (32 chars, 192 bits).
 * Uses Expo Crypto (`expo-crypto`) in React Native, with Web Crypto fallback for Jest/Node.
 * @returns {string}
 */
export function generateInvitationToken() {
  try {
    if (typeof Crypto.getRandomBytes === 'function') {
      const bytes = Crypto.getRandomBytes(24);
      if (bytes && bytes.length === 24) {
        return encodeBase64Url(bytes);
      }
    }
  } catch {
    // Fallback to globalThis.crypto if ExpoCrypto native module is unavailable in Jest
  }

  const cryptoObj = globalThis?.crypto;

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    cryptoObj.getRandomValues(bytes);
    return encodeBase64Url(bytes);
  }

  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID().replace(/-/g, '');
  }

  throw new Error('Cryptographically secure random generator is unavailable.');
}

/**
 * Validates that a token has a safe, expected format.
 * @param {string} token
 * @returns {boolean}
 */
export function isValidTokenFormat(token) {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  return (
    /^[A-Za-z0-9_-]{24,64}$/.test(trimmed) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      trimmed
    )
  );
}

/**
 * Extracts and validates an invitation token from a deep-link query object or pasted URL/token string.
 * @param {object|string} input
 * @returns {string|null}
 */
export function extractTokenFromInput(input) {
  if (!input) return null;

  if (typeof input === 'object' && input.token) {
    const candidate = Array.isArray(input.token) ? input.token[0] : input.token;
    const trimmed = String(candidate).trim();
    return isValidTokenFormat(trimmed) ? trimmed : null;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    if (isValidTokenFormat(trimmed)) {
      return trimmed;
    }

    // Handle pasted deep link URL (e.g. splitter://group/join?token=...)
    const match = trimmed.match(/[?&]token=([^&#\s]+)/i);
    if (match && match[1]) {
      try {
        const decoded = decodeURIComponent(match[1]).trim();
        return isValidTokenFormat(decoded) ? decoded : null;
      } catch {
        return null;
      }
    }
  }

  return null;
}

/**
 * Checks if an invitation document is active (not revoked and not expired).
 * @param {object|null} invitationDoc
 * @param {number} [now]
 * @returns {{ active: boolean, reason: string|null }}
 */
export function checkInvitationStatus(invitationDoc, now = Date.now()) {
  if (!invitationDoc) {
    return { active: false, reason: 'Invitation link was not found.' };
  }
  if (invitationDoc.isRevoked === true) {
    return { active: false, reason: 'This invitation link has been revoked by the group creator.' };
  }
  if (
    typeof invitationDoc.expiresAt === 'number' &&
    invitationDoc.expiresAt > 0 &&
    now > invitationDoc.expiresAt
  ) {
    return { active: false, reason: 'This invitation link has expired.' };
  }
  return { active: true, reason: null };
}

/**
 * Generates an Expo Router deep link for joining a group.
 * Produces `splitter://group/join?token=<token>` in standalone/dev builds.
 * @param {string} token
 * @returns {string}
 */
export function generateInvitationLink(token) {
  try {
    return Linking.createURL('group/join', {
      scheme: 'splitter',
      queryParams: { token },
    });
  } catch {
    return `splitter://group/join?token=${encodeURIComponent(token)}`;
  }
}

/**
 * Builds a shareable message containing both the deep link and manual token fallback.
 * @param {string} groupName
 * @param {string} token
 * @returns {string}
 */
export function buildInvitationShareMessage(groupName, token) {
  const deepLink = generateInvitationLink(token);
  const webLink = `https://splitter.app/group/join?token=${encodeURIComponent(token)}`;
  return `Join "${groupName}" on Splitter!\n\n🔗 Link: ${deepLink}\n🌐 Web: ${webLink}\n\nIf the link doesn't open, copy it and paste into Splitter → Join Group, or enter this invite token:\n${token}`;
}
