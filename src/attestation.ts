import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

type JsonLike = null | boolean | number | string | JsonLike[] | { [key: string]: JsonLike };

function normalize(value: unknown): JsonLike {
  if (value === null || typeof value === "boolean" || typeof value === "number" || typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, child]) => child !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, normalize(child)]),
    );
  }
  throw new TypeError(`Cannot attest value of type ${typeof value}.`);
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function sha256Bytes(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function deriveSigningSeed(secret: string): Buffer {
  const decoded = Buffer.from(secret, "base64");
  if (decoded.length === 32) return decoded;

  // Hosting platforms commonly generate high-entropy text rather than a
  // base64-encoded 32-byte value. Hashing that secret gives Ed25519 the exact
  // seed length it requires while keeping the deployment key deterministic.
  return createHash("sha256").update(secret).digest();
}

function loadSigningKey(): { privateKey: KeyObject; ephemeral: boolean } {
  const encoded = process.env.TRUSTSIEVE_SIGNING_PRIVATE_KEY_B64?.trim();
  if (encoded) {
    return {
      privateKey: createPrivateKey({ key: Buffer.from(encoded, "base64"), format: "der", type: "pkcs8" }),
      ephemeral: false,
    };
  }
  const encodedSeed = process.env.TRUSTSIEVE_SIGNING_SEED?.trim();
  if (encodedSeed) {
    const seed = deriveSigningSeed(encodedSeed);
    // RFC 8410 PKCS#8 wrapper for a raw 32-byte Ed25519 seed.
    const prefix = Buffer.from("302e020100300506032b657004220420", "hex");
    return {
      privateKey: createPrivateKey({ key: Buffer.concat([prefix, seed]), format: "der", type: "pkcs8" }),
      ephemeral: false,
    };
  }
  return { privateKey: generateKeyPairSync("ed25519").privateKey, ephemeral: true };
}

const signingKey = loadSigningKey();
const publicKey = createPublicKey(signingKey.privateKey);
const publicKeyBase64 = publicKey.export({ format: "der", type: "spki" }).toString("base64");
const keyId = `sha256:${sha256Bytes(publicKeyBase64).slice(0, 24)}`;

export interface ReceiptAttestation {
  algorithm: "Ed25519";
  key_id: string;
  public_key_spki_b64: string;
  payload_sha256: string;
  signature_b64: string;
  ephemeral_key: boolean;
}

export function signingKeyCard() {
  return {
    algorithm: "Ed25519" as const,
    key_id: keyId,
    public_key_spki_b64: publicKeyBase64,
    ephemeral_key: signingKey.ephemeral,
  };
}

export function attestReceipt(payload: unknown): ReceiptAttestation {
  const canonical = canonicalJson(payload);
  return {
    ...signingKeyCard(),
    payload_sha256: sha256Bytes(canonical),
    signature_b64: sign(null, Buffer.from(canonical), signingKey.privateKey).toString("base64"),
  };
}

export function verifyReceipt(candidate: unknown) {
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    return { valid: false, trusted_key: false, reason: "receipt_must_be_an_object" } as const;
  }
  const { attestation, ...payload } = candidate as Record<string, unknown>;
  if (typeof attestation !== "object" || attestation === null || Array.isArray(attestation)) {
    return { valid: false, trusted_key: false, reason: "attestation_missing" } as const;
  }
  const proof = attestation as Record<string, unknown>;
  if (
    proof.algorithm !== "Ed25519" ||
    typeof proof.key_id !== "string" ||
    typeof proof.public_key_spki_b64 !== "string" ||
    typeof proof.payload_sha256 !== "string" ||
    typeof proof.signature_b64 !== "string"
  ) {
    return { valid: false, trusted_key: false, reason: "attestation_invalid" } as const;
  }

  try {
    const canonical = canonicalJson(payload);
    const hashMatches = sha256Bytes(canonical) === proof.payload_sha256;
    const suppliedKey = createPublicKey({
      key: Buffer.from(proof.public_key_spki_b64, "base64"),
      format: "der",
      type: "spki",
    });
    const signatureValid = verify(
      null,
      Buffer.from(canonical),
      suppliedKey,
      Buffer.from(proof.signature_b64, "base64"),
    );
    const trustedKey = proof.key_id === keyId && proof.public_key_spki_b64 === publicKeyBase64;
    return {
      valid: hashMatches && signatureValid,
      trusted_key: trustedKey,
      reason: hashMatches && signatureValid ? "signature_valid" : "signature_invalid",
      key_id: proof.key_id,
    } as const;
  } catch {
    return { valid: false, trusted_key: false, reason: "attestation_unreadable" } as const;
  }
}
