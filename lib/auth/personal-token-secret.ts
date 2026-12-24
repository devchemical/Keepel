import { createHash, randomBytes } from "node:crypto"

/** The prefix lets people and secret scanners recognise a leaked token. */
const PREFIX = "keepel_pat_"
const SECRET_PATTERN = /^keepel_pat_[\w-]{43}$/

export function createPersonalTokenSecret(): string {
  return `${PREFIX}${randomBytes(32).toString("base64url")}`
}

export function isPersonalTokenSecret(value: string): boolean {
  return SECRET_PATTERN.test(value)
}

/** 256 random bits cannot be guessed, so a fast hash is enough and allows finding the token by it. */
export function hashPersonalToken(secret: string): Buffer {
  return createHash("sha256").update(secret).digest()
}
