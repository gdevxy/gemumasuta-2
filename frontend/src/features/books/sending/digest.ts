import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'

const PART = 4 * 1024 * 1024

/** The browser's own SHA-256 wants a whole file in memory, so the file is read in parts. */
export async function digestOf(file: Blob, onProgress: (read: number) => void = () => undefined): Promise<string> {
  const hash = sha256.create()
  for (let start = 0; start < file.size; start += PART) {
    const part = file.slice(start, start + PART)
    hash.update(new Uint8Array(await part.arrayBuffer()))
    onProgress(start + part.size)
  }
  return bytesToHex(hash.digest())
}
