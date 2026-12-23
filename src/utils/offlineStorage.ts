import { AuthenticatedSession } from '../types/gcsante';

const OFFLINE_PROFILE_KEY = 'gcsante_offline_profile_v1';
const OFFLINE_DIRTY_KEYS_KEY = 'gcsante_offline_dirty_keys_v1';

// Strictly non-sensitive display profile (never stores passwords or auth tokens)
export interface OfflineUserProfileSnapshot {
  user: AuthenticatedSession['user'];
  savedAt: string;
}

export function saveOfflineUserProfile(user: AuthenticatedSession['user']): void {
  try {
    const snapshot: OfflineUserProfileSnapshot = {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        userRole: user.userRole,
        pole: user.pole,
        service: user.service,
        counterLabel: user.counterLabel,
        ...(Array.isArray(user.allowedStorageLocationIds)
          ? { allowedStorageLocationIds: user.allowedStorageLocationIds }
          : {}),
      },
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function readOfflineUserProfile(): OfflineUserProfileSnapshot | null {
  try {
    const raw = localStorage.getItem(OFFLINE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineUserProfileSnapshot>;
    if (!parsed?.user || typeof parsed.user.email !== 'string') return null;
    return {
      user: parsed.user,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function clearOfflineUserProfile(): void {
  try {
    localStorage.removeItem(OFFLINE_PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function readOfflineDirtyKeys(): string[] {
  try {
    const raw = localStorage.getItem(OFFLINE_DIRTY_KEYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((k): k is string => typeof k === 'string' && k.length > 0))
    );
  } catch {
    return [];
  }
}

export function addOfflineDirtyKeys(keys: string[]): string[] {
  const merged = Array.from(new Set([...readOfflineDirtyKeys(), ...keys]));
  try {
    localStorage.setItem(OFFLINE_DIRTY_KEYS_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}

export function clearOfflineDirtyKeys(keysToRemove?: string[]): string[] {
  if (!keysToRemove) {
    try {
      localStorage.removeItem(OFFLINE_DIRTY_KEYS_KEY);
    } catch {
      // ignore
    }
    return [];
  }
  const removeSet = new Set(keysToRemove);
  const remaining = readOfflineDirtyKeys().filter((k) => !removeSet.has(k));
  try {
    if (remaining.length === 0) {
      localStorage.removeItem(OFFLINE_DIRTY_KEYS_KEY);
    } else {
      localStorage.setItem(OFFLINE_DIRTY_KEYS_KEY, JSON.stringify(remaining));
    }
  } catch {
    // ignore
  }
  return remaining;
}
