import { get, writable } from 'svelte/store';
import {
  signUpWithEmail,
  signInWithEmail,
  signOut,
  getSession,
  resetPassword,
  registerUnauthorizedHandler,
  type ISession,
} from '../api';

export const authSession = writable<ISession | null>(null);
export const isInitialized = writable(false);

export const authStore = {
  async initialize() {
    registerUnauthorizedHandler(() => authSession.set(null));
    try {
      authSession.set(await getSession());
    } finally {
      isInitialized.set(true);
    }
  },
  signUp: signUpWithEmail,
  async signIn(email: string, password: string) {
    const result = await signInWithEmail(email, password);
    if (result.success && result.session) authSession.set(result.session);
    return result;
  },
  async signOut() {
    const result = await signOut();
    authSession.set(null);
    return result;
  },
  resetPassword,
  getUser: () => get(authSession)?.user ?? null,
  getSession: () => get(authSession),
};
