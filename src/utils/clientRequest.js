// Client-generated idempotency key for every purchase attempt.
// The backend derives the transaction reference from this value
// (`<PREFIX>-<client_request_id>`), so a retry after a timeout or a
// double-tap resolves to the SAME order instead of charging twice.
export function newClientRequestId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to the non-crypto fallback
  }
  return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

const STORAGE_KEY = 'vtu_pending_purchase';

/**
 * Idempotency key for a purchase payload. Reuses the SAME key when the user
 * retries an identical purchase after a transport error/timeout (no response
 * from the server), so the backend matches the original order instead of
 * debiting twice. A definitive server response must call clearIdempotency().
 */
export function idempotencyFor(payload) {
  let key;
  try {
    key = JSON.stringify(payload);
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && saved.key === key && saved.id) return saved.id;
    }
  } catch {
    key = undefined;
  }
  const id = newClientRequestId();
  try {
    if (key !== undefined) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ key, id, ts: Date.now() }));
    }
  } catch {
    // storage unavailable (private mode) — in-page retries still guarded by refs
  }
  return id;
}

/** Call once the server has answered (success OR definitive rejection). */
export function clearIdempotency() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** User-facing message for a failed purchase call. */
export function purchaseErrorMessage(err, fallback = 'Purchase failed') {
  if (!err?.response) {
    return 'Connection lost before we got a reply. Tap the button again to safely retry the same order — you will not be charged twice.';
  }
  const data = err.response.data;
  const errorText = Array.isArray(data?.error)
    ? data.error.map((e) => (typeof e === 'string' ? e : e?.message)).filter(Boolean).join(' ')
    : (typeof data?.error === 'string' ? data.error : data?.error?.message);
  return data?.message || data?.detail || errorText || fallback;
}
