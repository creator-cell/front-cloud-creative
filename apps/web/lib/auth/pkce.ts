const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

export const createPkcePair = async (): Promise<{
  verifier: string;
  challenge: string;
}> => {
  const verifierBytes = new Uint8Array(32);
  crypto.getRandomValues(verifierBytes);
  const verifier = toBase64Url(verifierBytes);
  const hashed = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  const challenge = toBase64Url(new Uint8Array(hashed));
  return { verifier, challenge };
};

export const createState = (): string => {
  const stateBytes = new Uint8Array(16);
  crypto.getRandomValues(stateBytes);
  return toBase64Url(stateBytes);
};
