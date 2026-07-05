import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { snapshotSettings } from '../../electron/settingsService'
import { SettingsView, settingsValuesFrom } from './SettingsView'

describe('SettingsView', () => {
  const snapshot = snapshotSettings('/safe/path/.env', 'POLZA_API_KEY=never-render-this\nYANDEX_FOLDER_ID=folder\n')

  it('renders all settings groups and keeps secrets masked', () => {
    const html = renderToStaticMarkup(<SettingsView initialSnapshot={snapshot} onClose={() => undefined} />)
    expect(html).toContain('API Providers')
    expect(html).toContain('Benchmark Models')
    expect(html).toContain('UI Preferences')
    expect(snapshot.groups.find((group) => group.id === 'ui')?.fields.map((field) => field.label)).toEqual(expect.arrayContaining(['Start in Compact Mode', 'Compact window width']))
    expect(html).toContain('••••••••••••')
    expect(html).not.toContain('never-render-this')
  })

  it('builds editable number and boolean values without secrets', () => {
    const values = settingsValuesFrom(snapshot)
    expect(values.UI_ANSWER_FONT_SIZE).toBe(15)
    expect(values.UI_COMPACT_MODE).toBe(true)
    expect(values.COMPACT_MODE_ENABLED_DEFAULT).toBe(false)
    expect(values.COMPACT_WINDOW_WIDTH).toBe(1000)
    expect(values.UI_SHOW_COMPACT_BUTTON).toBe(true)
    expect(values.POLZA_API_KEY).toBeUndefined()
  })
})
