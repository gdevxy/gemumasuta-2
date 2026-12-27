import type { Brand } from './BrandMark'

const HOSTS: Partial<Record<string, Brand>> = { 'claude.ai': 'claude', 'claude.com': 'claude', 'chatgpt.com': 'openai' }
const THIS_COMPUTER = ['localhost', '127.0.0.1', '[::1]']

/** Assistants name themselves, so a mark is only shown for an address that belongs to its owner. */
export const brandOfHost = (host: string) => HOSTS[host]

/** For those the GM has allowed already. Programs on their own computer have no address that tells them apart. */
export const brandOfAssistant = ({ assistant, host }: { assistant: string; host: string }): Brand | undefined =>
  brandOfHost(host) ?? (THIS_COMPUTER.includes(host) && /^claude code\b/i.test(assistant) ? 'claude-code' : undefined)
