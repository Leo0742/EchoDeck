import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { SettingsService, snapshotSettings, updateEnv, validateSettings } from './settingsService'

const temporary: string[] = []
afterEach(() => { for (const directory of temporary.splice(0)) fs.rmSync(directory, { recursive: true, force: true }) })

describe('SettingsService', () => {
  it('masks secrets in snapshots while reporting configured state', () => {
    const snapshot = snapshotSettings('/tmp/.env', 'POLZA_API_KEY=super-secret\nYANDEX_FOLDER_ID=folder\n')
    const secret = snapshot.groups.flatMap((group) => group.fields).find((field) => field.key === 'POLZA_API_KEY')!
    expect(secret.configured).toBe(true)
    expect(secret.value).toBeUndefined()
    expect(JSON.stringify(snapshot)).not.toContain('super-secret')
  })

  it('exposes answer language mode and collapsible advanced settings', () => {
    const snapshot = snapshotSettings('/tmp/.env', 'ANSWER_LANGUAGE_MODE=ru\n')
    const fields = snapshot.groups.flatMap((group) => group.fields)
    expect(fields.find((field) => field.key === 'ANSWER_LANGUAGE_MODE')?.value).toBe('ru')
    expect(fields.some((field) => field.advanced)).toBe(true)
  })

  it('preserves unknown settings and updates known values', () => {
    const output = updateEnv('UNKNOWN=value\nUI_COMPACT_MODE=false\n', { UI_COMPACT_MODE: true, UI_ANSWER_FONT_SIZE: 16 })
    expect(output).toContain('UNKNOWN=value')
    expect(output).toContain('UI_COMPACT_MODE=true')
    expect(output).toContain('UI_ANSWER_FONT_SIZE=16')
  })

  it('validates numeric ranges and enabled model identifiers', () => {
    const errors = validateSettings({
      UI_ANSWER_FONT_SIZE: 50,
      ANSWER_MODEL_3_ENABLED: true,
      ANSWER_MODEL_3_PROVIDER: 'polza',
      ANSWER_MODEL_3_MODEL: ''
    })
    expect(errors.UI_ANSWER_FONT_SIZE).toContain('Maximum')
    expect(errors.ANSWER_MODEL_3_MODEL).toContain('model ID')
  })

  it('creates a backup and does not overwrite secrets omitted by the UI', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'echodeck-settings-'))
    temporary.push(directory)
    const target = path.join(directory, '.env')
    fs.writeFileSync(target, 'POLZA_API_KEY=keep-me\nUI_COMPACT_MODE=false\n')
    const service = new SettingsService(target)
    expect(service.save({ UI_COMPACT_MODE: true })).toEqual({ ok: true, restartRequired: true })
    expect(fs.readFileSync(target, 'utf8')).toContain('POLZA_API_KEY=keep-me')
    expect(fs.readFileSync(`${target}.backup`, 'utf8')).toContain('UI_COMPACT_MODE=false')
  })

  it('creates a missing env file safely', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'echodeck-settings-'))
    temporary.push(directory)
    const target = path.join(directory, '.env')
    const service = new SettingsService(target)
    expect(service.save({ UI_COMPACT_MODE: true }).ok).toBe(true)
    expect(fs.readFileSync(target, 'utf8')).toBe('UI_COMPACT_MODE=true\n')
  })
})
