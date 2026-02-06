import crypto from "crypto";

type PkceEntry = {
  verifier: string;
  createdAt: number;
};

const STORE = new Map<string, PkceEntry>();
const DEFAULT_TTL_MS = 10 * 60 * 1000;

const toBase64Url = (buffer: Buffer): string =>
  buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

export const generatePkcePair = (): {
  state: string;
  verifier: string;
  challenge: string;
} => {
  const state = toBase64Url(crypto.randomBytes(16));
  const verifier = toBase64Url(crypto.randomBytes(32));
  const challenge = toBase64Url(
    crypto.createHash("sha256").update(verifier).digest()
  );
  return { state, verifier, challenge };
};

export const savePkceVerifier = (state: string, verifier: string): void => {
  STORE.set(state, { verifier, createdAt: Date.now() });
};

export const consumePkceVerifier = (state: string): string | null => {
  const entry = STORE.get(state);
  if (!entry) {
    return null;
  }
  STORE.delete(state);
  if (Date.now() - entry.createdAt > DEFAULT_TTL_MS) {
    return null;
  }
  return entry.verifier;
};

export const purgeExpiredPkce = (): void => {
  const now = Date.now();
  for (const [state, entry] of STORE.entries()) {
    if (now - entry.createdAt > DEFAULT_TTL_MS) {
      STORE.delete(state);
    }
  }
};

let cleanupIntervalStarted = false;
export const startPkceCleanup = (): void => {
  if (cleanupIntervalStarted) return;
  cleanupIntervalStarted = true;
  setInterval(purgeExpiredPkce, DEFAULT_TTL_MS).unref?.();
};
