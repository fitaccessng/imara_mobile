import { getApiSessionStorageKey } from "@/config";

export async function persistSessionFromNativeCookieJar(): Promise<void> {
  localStorage.setItem(getApiSessionStorageKey(), "browser-session");
}

export async function clearStoredSession(): Promise<void> {
  localStorage.removeItem(getApiSessionStorageKey());
}

export async function hasStoredSession(): Promise<boolean> {
  return localStorage.getItem(getApiSessionStorageKey()) !== null;
}
