/** The JSON record files at the repository root, `galactica-map.json` and `galactica-health.json`: a safe read and strict decoding. */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isRecord, isString, type UnknownRecord } from './json.ts'
import { missingFile, readRepositoryFile, UnsafeReadError } from './safe-read.ts'

export type RecordRead<T> =
  | { readonly status: 'absent' }
  | { readonly status: 'unreadable'; readonly message: string }
  | { readonly status: 'ready'; readonly file: T }

type Parsed<T> = T | { readonly problem: string }

class RecordProblem extends Error {}

export function problem(message: string): never {
  throw new RecordProblem(message)
}

export function objectAt(key: string, value: unknown): UnknownRecord {
  if (!isRecord(value)) problem(`${key}: expected an object`)
  return value
}

export function textAt(key: string, value: unknown): string {
  if (!isString(value) || value === '') problem(`${key}: expected a non-empty string`)
  return value
}

export function countAt(key: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    problem(`${key}: expected a whole number of at least 0`)
  }
  return value
}

export function onlyKeys(key: string, value: UnknownRecord, allowed: readonly string[]) {
  const unknown = Object.keys(value).find(name => !allowed.includes(name))
  if (unknown !== undefined) problem(`${key}: unknown key ${unknown}`)
}

/** The record `decode` makes of the JSON in `text`, or the problem it reports. */
export function parseRecord<T extends object>(
  text: string,
  decode: (raw: unknown) => T
): Parsed<T> {
  try {
    return decode(JSON.parse(text))
  } catch (error) {
    if (error instanceof RecordProblem) return { problem: error.message }
    if (error instanceof SyntaxError) {
      return { problem: `invalid JSON: ${error.message.replace(/\s+/g, ' ')}` }
    }
    throw error
  }
}

/** The record in `file` at `root`, read with the same rules as other repository files. */
export function readRecord<T extends object>(
  root: string,
  file: string,
  name: string,
  parse: (text: string) => Parsed<T>
): RecordRead<T> {
  const unreadable = (detail: string) =>
    ({ status: 'unreadable', message: `${name} ${file} could not be read: ${detail}` }) as const
  try {
    const text = readRepositoryFile(root, join(root, file), {
      fileExists: existsSync,
      readFile: path => readFileSync(path, 'utf8')
    })
    const parsed = parse(text)
    return 'problem' in parsed ? unreadable(parsed.problem) : { status: 'ready', file: parsed }
  } catch (error) {
    if (missingFile(error)) return { status: 'absent' }
    return unreadable(error instanceof UnsafeReadError ? error.reason : (error as Error).message)
  }
}
