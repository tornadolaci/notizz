/**
 * API Module Index
 * Exports all backend API related modules
 */

export { registerUnauthorizedHandler } from './client';
export type { IUser, ISession } from './types';
export {
  signUpWithEmail,
  signInWithEmail,
  signOut,
  getSession,
  resetPassword,
  confirmPasswordReset,
  type AuthResult,
} from './auth.service';
