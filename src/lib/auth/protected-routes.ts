/**
 * Which pages need a session - shared by the proxy (gatekeeping) and server data helpers
 * (sending someone whose session ended to sign in, instead of crashing the page).
 */

/** Ops console routes that need a staff cookie. Public staff pages stay reachable signed out
 *  (confirm-email: opened from an email, often on another device). */
export const STAFF_PROTECTED = /^\/ops(?!\/(login|forgot-password|reset|invite|session-expired|confirm-email))/;

/** Customer routes that need a customer cookie. Browsing stays public. */
export const CUSTOMER_PROTECTED = /^\/(orders|account|saved|notifications|support|checkout|password-updated|requests)(\/|$)/;
