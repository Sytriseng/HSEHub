import crypto from 'node:crypto'
import argon2 from 'argon2'

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url')
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 3, parallelism: 1 })
}

export function encryptSecret(plaintext: string): { ciphertext: Buffer; iv: Buffer; authTag: Buffer } {
  const keyMaterial = crypto.createHash('sha256').update(process.env.SESSION_SECRET ?? 'development-only-change-this-secret-before-production').digest()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', keyMaterial, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return { ciphertext, iv, authTag: cipher.getAuthTag() }
}

export function decryptSecret(ciphertext: Buffer, iv: Buffer, authTag: Buffer): string {
  const keyMaterial = crypto.createHash('sha256').update(process.env.SESSION_SECRET ?? 'development-only-change-this-secret-before-production').digest()
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyMaterial, iv)
  decipher.setAuthTag(authTag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

export function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password)
}
