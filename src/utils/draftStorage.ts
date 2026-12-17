export function saveDraft<T extends { draft_key: string }>(draft: T): Promise<void> {
  try {
    localStorage.setItem(`ms_draft_${draft.draft_key}`, JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
  return Promise.resolve();
}

export function loadDraft<T>(key: string): Promise<T | null> {
  try {
    const raw = localStorage.getItem(`ms_draft_${key}`);
    return Promise.resolve(raw ? (JSON.parse(raw) as T) : null);
  } catch {
    return Promise.resolve(null);
  }
}

export function clearDraft(key: string): Promise<void> {
  try {
    localStorage.removeItem(`ms_draft_${key}`);
  } catch {
    // ignore
  }
  return Promise.resolve();
}
