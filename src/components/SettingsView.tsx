import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, Clipboard, Eye, EyeOff, RotateCcw, Save, Settings2 } from 'lucide-react'
import type { EchoDeckApi, SettingValue, SettingsField, SettingsSnapshot } from '../types'
import { resetWorkspaceWidths } from '../workspaceLayout'

interface SettingsViewProps {
  api?: EchoDeckApi
  onClose: () => void
  initialSnapshot?: SettingsSnapshot
}

export const settingsValuesFrom = (snapshot: SettingsSnapshot) => Object.fromEntries(snapshot.groups.flatMap((group) => group.fields).filter((field) => field.kind !== 'secret').map((field) => [field.key, field.value ?? field.defaultValue ?? '']))

export function SettingsView({ api, onClose, initialSnapshot }: SettingsViewProps) {
  const [snapshot, setSnapshot] = useState<SettingsSnapshot | undefined>(initialSnapshot)
  const [activeGroup, setActiveGroup] = useState(initialSnapshot?.groups[0]?.id ?? 'providers')
  const [values, setValues] = useState<Record<string, SettingValue>>(() => initialSnapshot ? settingsValuesFrom(initialSnapshot) : {})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!api) return
    void api.getSettings().then((next) => { setSnapshot(next); setValues(settingsValuesFrom(next)); setActiveGroup(next.groups[0]?.id ?? '') })
  }, [api])

  const group = useMemo(() => snapshot?.groups.find((item) => item.id === activeGroup), [activeGroup, snapshot])
  const update = (key: string, value: SettingValue) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => { const next = { ...current }; delete next[key]; return next })
    setMessage('')
  }
  const reveal = async (field: SettingsField) => {
    if (!api) return
    if (revealed[field.key] !== undefined) { setRevealed((current) => { const next = { ...current }; delete next[field.key]; return next }); return }
    const result = await api.revealSettingSecret(field.key)
    if (result.ok) {
      const value = result.value ?? ''
      setRevealed((current) => ({ ...current, [field.key]: value }))
      setValues((current) => ({ ...current, [field.key]: value }))
    }
    else setMessage(result.error ?? 'Could not reveal secret.')
  }
  const save = async () => {
    if (!api) return
    setSaving(true)
    const result = await api.saveSettings(values)
    setSaving(false)
    if (!result.ok) { setErrors(result.errors ?? {}); setMessage(result.error ?? 'Fix the highlighted settings.'); return }
    setMessage('Saved to .env with a backup. Restart EchoDeck to apply changes.')
  }
  const reset = () => snapshot && setValues(settingsValuesFrom(snapshot))
  const restoreDefaults = () => {
    if (!snapshot) return
    const defaults = Object.fromEntries(snapshot.groups.flatMap((item) => item.fields).filter((field) => field.kind !== 'secret').map((field) => [field.key, field.defaultValue ?? '']))
    setValues(defaults)
    setMessage('Defaults restored in the form. Save to write them.')
  }
  const renderField = (field: SettingsField, index: number) => {
    const secretValue = revealed[field.key]
    const id = `setting-${field.key}`
    const startsModel = field.key.match(/ANSWER_MODEL_\d+_ENABLED/) && index > 0
    return <div className={`setting-field${startsModel ? ' setting-field-divider' : ''}`} key={field.key}>
      <div className="setting-copy"><label htmlFor={id}>{field.label}</label><code>{field.key}</code>{field.description ? <p>{field.description}</p> : null}</div>
      <div className="setting-control">
        {field.kind === 'boolean' ? <button id={id} type="button" role="switch" aria-checked={Boolean(values[field.key])} className={`setting-toggle${values[field.key] ? ' active' : ''}`} onClick={() => update(field.key, !values[field.key])}><span />{values[field.key] ? 'On' : 'Off'}</button> : null}
        {field.kind === 'select' ? <select id={id} value={String(values[field.key] ?? '')} onChange={(event) => update(field.key, event.target.value)}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : null}
        {field.kind === 'number' ? <input id={id} type="number" min={field.min} max={field.max} step={field.step ?? 1} value={String(values[field.key] ?? '')} onChange={(event) => update(field.key, event.target.value === '' ? '' : Number(event.target.value))} /> : null}
        {field.kind === 'text' ? <input id={id} type="text" value={String(values[field.key] ?? '')} onChange={(event) => update(field.key, event.target.value)} /> : null}
        {field.kind === 'secret' ? <div className="setting-secret"><input id={id} type={secretValue === undefined ? 'password' : 'text'} readOnly={secretValue === undefined} value={secretValue === undefined ? (field.configured ? '••••••••••••' : '') : String(values[field.key] ?? '')} onChange={(event) => update(field.key, event.target.value)} placeholder="Not configured — reveal to edit" /><button type="button" onClick={() => void reveal(field)} title="Reveal secret intentionally">{secretValue === undefined ? <Eye size={14} /> : <EyeOff size={14} />}</button><button type="button" onClick={() => void api?.copySettingSecret(field.key)} title="Copy secret"><Clipboard size={14} /></button></div> : null}
        {errors[field.key] ? <span className="setting-error">{errors[field.key]}</span> : null}
      </div>
    </div>
  }

  return (
    <section className="settings-screen" aria-label="EchoDeck settings">
      <header className="settings-header">
        <div><Settings2 size={17} /><div><h1>Settings</h1><p>Safe `.env` editor · changes apply after restart</p></div></div>
        <button className="button" onClick={onClose}><ArrowLeft size={14} /> Back to Live</button>
      </header>
      {!snapshot ? <div className="settings-loading">Loading settings…</div> : (
        <div className="settings-layout">
          <nav className="settings-nav" aria-label="Settings groups">
            {snapshot.groups.map((item) => <button key={item.id} className={activeGroup === item.id ? 'active' : ''} onClick={() => setActiveGroup(item.id)}>{item.label}</button>)}
            <div className="settings-target"><span>Configuration file</span><code>{snapshot.target}</code></div>
          </nav>
          <div className="settings-main">
            <div className="settings-section-heading"><h2>{group?.label}</h2><p>{group?.description}</p></div>
            <div className="settings-fields">
              {group?.fields.filter((field) => !field.advanced).map(renderField)}
              {group?.fields.some((field) => field.advanced) ? <details className="settings-advanced">
                <summary>Advanced</summary>
                <p>Provider tuning and diagnostics. Change these only when you know the expected API behavior.</p>
                {group.fields.filter((field) => field.advanced).map(renderField)}
              </details> : null}
            </div>
          </div>
        </div>
      )}
      <footer className="settings-footer">
        <div>{message ? <span className="settings-message"><Check size={13} /> {message}</span> : <span>Secrets stay masked unless you explicitly reveal them.</span>}</div>
        <button className="button" onClick={restoreDefaults}><RotateCcw size={14} /> Restore defaults</button>
        <button className="button" onClick={() => { resetWorkspaceWidths(localStorage); setMessage('Live workspace layout reset.') }}>Reset layout</button>
        <button className="button" onClick={reset}>Reset changes</button>
        <button className="button button-primary" onClick={() => void save()} disabled={!snapshot || saving}><Save size={14} /> {saving ? 'Saving…' : 'Save settings'}</button>
      </footer>
    </section>
  )
}
