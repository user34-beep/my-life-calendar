import { useEffect, useMemo, useRef, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { CalendarDays, Moon, Sun, Download, Upload, Settings2, Heart, Clock3, Sparkles, X, Check, Smartphone } from 'lucide-react'

type EventItem = { id: string; title: string; date: string; note?: string }
type LifeWallpaperPlugin = {
  setData(options: { dob: string; lifespan: number; theme: 'dark' | 'light' }): Promise<void>
  openPicker(): Promise<void>
}
const LifeWallpaper = registerPlugin<LifeWallpaperPlugin>('LifeWallpaper')
type AppData = { dob: string; lifespan: number; theme: 'dark' | 'light'; events: EventItem[]; notes: Record<string, string> }
const KEY = 'my-life-calendar-v1'
const defaultData: AppData = { dob: '', lifespan: 90, theme: 'dark', events: [], notes: {} }
const today = new Date()

function loadData(): AppData {
  try {
    const saved = localStorage.getItem(KEY)
    return saved ? { ...defaultData, ...JSON.parse(saved) } : defaultData
  } catch { return defaultData }
}
function startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()) }
function weeksBetween(a: Date, b: Date) { return Math.max(0, Math.floor((startOfDay(b).getTime() - startOfDay(a).getTime()) / 604800000)) }
function dateFromISO(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}
function formatDate(d: Date) { return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) }

export default function App() {
  const [data, setData] = useState<AppData>(loadData)
  const [tab, setTab] = useState<'life' | 'events'>('life')
  const [showSettings, setShowSettings] = useState(false)
  const [wallpaperBusy, setWallpaperBusy] = useState(false)
  const [eventTitle, setEventTitle] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null)
  const [weekNote, setWeekNote] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)) }, [data])
  useEffect(() => { document.documentElement.dataset.theme = data.theme }, [data.theme])
  useEffect(() => {
    if (Capacitor.isNativePlatform() && data.dob) {
      LifeWallpaper.setData({ dob: data.dob, lifespan: data.lifespan, theme: data.theme }).catch(console.warn)
    }
  }, [data.dob, data.lifespan, data.theme])

  const birth = useMemo(() => data.dob ? dateFromISO(data.dob) : null, [data.dob])
  const totalWeeks = data.lifespan * 52
  const livedWeeks = birth && birth <= today ? Math.min(totalWeeks, weeksBetween(birth, today)) : 0
  const progress = totalWeeks ? Math.min(100, livedWeeks / totalWeeks * 100) : 0
  const age = birth && birth <= today ? Math.floor((today.getTime() - birth.getTime()) / 31557600000) : null
  const daysThisYear = (new Date(today.getFullYear(), 11, 31).getTime() - startOfDay(today).getTime()) / 86400000
  const yearProgress = (today.getTime() - new Date(today.getFullYear(), 0, 1).getTime()) /
    (new Date(today.getFullYear() + 1, 0, 1).getTime() - new Date(today.getFullYear(), 0, 1).getTime()) * 100

  function update(patch: Partial<AppData>) { setData(prev => ({ ...prev, ...patch })) }
  async function setLiveWallpaper() {
    if (!Capacitor.isNativePlatform()) {
      alert('Install the Android APK to use the live wallpaper feature.')
      return
    }
    if (!data.dob) {
      alert('Please add your date of birth first.')
      setShowSettings(true)
      return
    }
    try {
      setWallpaperBusy(true)
      await LifeWallpaper.setData({ dob: data.dob, lifespan: data.lifespan, theme: data.theme })
      await LifeWallpaper.openPicker()
    } catch (error) {
      console.error('Live wallpaper error:', error)
      alert('Could not open the Android wallpaper preview. Please try again.')
    } finally {
      setWallpaperBusy(false)
    }
  }
  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'my-life-calendar-backup.json'; a.click()
    URL.revokeObjectURL(url)
  }
  function importBackup(file?: File) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup')
        setData({ ...defaultData, ...parsed })
        alert('Backup restored successfully.')
      } catch { alert('Could not read that backup file.') }
    }
    reader.readAsText(file)
  }
  function addEvent() {
    if (!eventTitle.trim() || !eventDate) return
    update({ events: [...data.events, { id: crypto.randomUUID(), title: eventTitle.trim(), date: eventDate }].sort((a,b) => a.date.localeCompare(b.date)) })
    setEventTitle(''); setEventDate('')
  }
  function saveWeekNote() {
    if (selectedWeek === null) return
    update({ notes: { ...data.notes, [String(selectedWeek)]: weekNote.trim() } })
    setSelectedWeek(null)
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><CalendarDays size={19}/></span><span>my life<span className="brand-light"> calendar</span></span></a>
      <div className="top-actions">
        <button className="icon-btn" aria-label="Toggle theme" onClick={() => update({ theme: data.theme === 'dark' ? 'light' : 'dark' })}>{data.theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</button>
        <button className="icon-btn" aria-label="Settings" onClick={() => setShowSettings(true)}><Settings2 size={18}/></button>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/> YOUR LIFE, IN PERSPECTIVE</div>
        <h1>Make every<br/><em>week count.</em></h1>
        <p className="hero-copy">A quiet reminder that time is precious. See your life as a collection of weeks, and choose how to fill the ones ahead.</p>
        {!data.dob && <div className="setup-card">
          <div><strong>Start with your birthday</strong><p>We'll use it to map your life calendar.</p></div>
          <label className="date-input"><span>Date of birth</span><input type="date" value={data.dob} max={today.toISOString().slice(0,10)} onChange={e => update({ dob: e.target.value })}/></label>
        </div>}
      </section>

      <section className="stats-grid">
        <div className="stat-card"><span className="stat-label">WEEKS LIVED</span><strong>{data.dob ? livedWeeks.toLocaleString() : '—'}</strong><small>{data.dob ? `${age} years old` : 'Add your birthday'}</small></div>
        <div className="stat-card"><span className="stat-label">WEEKS AHEAD</span><strong>{data.dob ? Math.max(0, totalWeeks - livedWeeks).toLocaleString() : '—'}</strong><small>Based on {data.lifespan} years</small></div>
        <div className="stat-card"><span className="stat-label">LIFE LIVED</span><strong>{data.dob ? `${progress.toFixed(1)}%` : '—'}</strong><small>A perspective, not a prediction</small></div>
      </section>

      <section className="progress-card">
        <div className="section-heading"><div><span className="eyebrow">A LITTLE PERSPECTIVE</span><h2>This year is unfolding</h2></div><span className="year-number">{today.getFullYear()}</span></div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${yearProgress}%` }}/></div>
        <div className="progress-meta"><span>{yearProgress.toFixed(1)}% of the year elapsed</span><span>{Math.max(0, Math.ceil(daysThisYear))} days remaining</span></div>
      </section>

      <section className="calendar-section">
        <div className="section-heading calendar-heading"><div><span className="eyebrow">THE BIG PICTURE</span><h2>Your life in weeks</h2><p>Each square represents one week. Filled squares are weeks already lived.</p></div><div className="legend"><span><i className="dot lived"/> Lived</span><span><i className="dot now"/> This week</span><span><i className="dot future"/> Ahead</span></div></div>
        <div className="calendar-frame">
          {!data.dob ? <div className="empty-state"><CalendarDays size={28}/><strong>Your calendar is waiting.</strong><span>Add your date of birth above to see your life in weeks.</span></div> :
          <div className="week-grid" aria-label={`${data.lifespan} year life calendar`}>
            {Array.from({ length: totalWeeks }, (_, i) => {
              const state = i < livedWeeks ? 'lived' : i === livedWeeks ? 'current' : 'future'
              return <button key={i} className={`week-cell ${state} ${data.notes[String(i)] ? 'has-note' : ''}`} title={`Week ${i + 1}${data.notes[String(i)] ? ': ' + data.notes[String(i)] : ''}`} onClick={() => { setSelectedWeek(i); setWeekNote(data.notes[String(i)] || '') }} aria-label={`Week ${i + 1}, ${state}`}/>
            })}
          </div>}
        </div>
        <div className="calendar-foot"><span>{data.lifespan} years · {totalWeeks.toLocaleString()} weeks</span><span>Tap any square to add a memory</span></div>
      </section>

      <section className="lower-grid">
        <div className="panel">
          <div className="section-heading"><div><span className="eyebrow">MARK THE MOMENTS</span><h2>Milestones</h2></div><Heart size={19} className="muted-icon"/></div>
          <div className="event-form"><input aria-label="Milestone title" placeholder="A birthday, a dream, a big day…" value={eventTitle} onChange={e => setEventTitle(e.target.value)}/><input aria-label="Milestone date" type="date" value={eventDate} onChange={e => setEventDate(e.target.value)}/><button className="primary-btn" onClick={addEvent}>Add</button></div>
          {data.events.length === 0 ? <p className="subtle-empty">The moments that matter belong here.</p> : <div className="event-list">{data.events.map(ev => <div className="event-row" key={ev.id}><div className="event-date">{new Date(ev.date + 'T00:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}</div><div className="event-title">{ev.title}<small>{new Date(ev.date + 'T00:00:00').getFullYear()}</small></div><button className="remove-btn" aria-label={`Delete ${ev.title}`} onClick={() => update({ events: data.events.filter(x => x.id !== ev.id) })}><X size={16}/></button></div>)}</div>}
        </div>
        <div className="panel reflection-panel">
          <span className="eyebrow">A GENTLE REMINDER</span>
          <div className="quote-mark">“</div>
          <blockquote>You don't have to do everything. You just have to be present for the life you're living.</blockquote>
          <div className="quote-rule"/>
          <span className="quote-caption">ONE WEEK AT A TIME</span>
        </div>
      </section>


      <section className="wallpaper-panel">
        <div className="wallpaper-copy">
          <span className="eyebrow">YOUR HOME SCREEN</span>
          <h2>Keep your weeks in view</h2>
          <p>Use your life calendar as an Android live wallpaper. The highlighted week moves forward automatically as each week passes.</p>
        </div>
        <div className="wallpaper-mini-preview" aria-hidden="true">
          <div className="wallpaper-mini-heading"><span>YOUR LIFE IN WEEKS</span><strong>{data.dob ? `${progress.toFixed(1)}%` : '90 YEARS'}</strong></div>
          <div className="wallpaper-mini-grid">
            {Array.from({ length: 260 }, (_, i) => <i key={i} className={data.dob && i < Math.min(260, livedWeeks) ? 'lived' : data.dob && i === livedWeeks ? 'current' : ''} />)}
          </div>
          <small>ONE WEEK AT A TIME</small>
        </div>
        <button className="primary-btn wallpaper-action" onClick={setLiveWallpaper} disabled={wallpaperBusy}>
          <Smartphone size={16} /> {wallpaperBusy ? 'Opening Android…' : 'Set as live wallpaper'}
        </button>
        <p className="wallpaper-note">Android will show a preview. Tap “Set wallpaper” there to apply it.</p>
      </section>

      <section className="backup-panel">
        <div><span className="eyebrow">YOUR DATA, YOURS</span><h2>Keep your calendar safe</h2><p>Your information is stored on this device. Export a backup to move it to another phone or keep a copy somewhere safe.</p></div>
        <div className="backup-actions"><button className="secondary-btn" onClick={exportBackup}><Download size={16}/> Export backup</button><button className="secondary-btn" onClick={() => importRef.current?.click()}><Upload size={16}/> Import backup</button><input ref={importRef} type="file" accept="application/json" hidden onChange={e => importBackup(e.target.files?.[0])}/></div>
      </section>
    </main>

    <footer><span>MY LIFE CALENDAR</span><span>Be here for the weeks you're in.</span></footer>

    {showSettings && <div className="modal-backdrop" onClick={() => setShowSettings(false)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">PERSONALIZE</span><h2>Calendar settings</h2></div><button className="icon-btn" onClick={() => setShowSettings(false)}><X size={18}/></button></div>
      <label className="field-label">Date of birth<input type="date" value={data.dob} max={today.toISOString().slice(0,10)} onChange={e => update({ dob: e.target.value })}/></label>
      <label className="field-label">Expected lifespan <strong>{data.lifespan} years</strong><input type="range" min="50" max="110" value={data.lifespan} onChange={e => update({ lifespan: Number(e.target.value) })}/><small>This is a planning setting, not a prediction of your lifespan.</small></label>
      <div className="field-label">Appearance<div className="theme-options"><button className={data.theme === 'dark' ? 'selected' : ''} onClick={() => update({theme:'dark'})}><Moon size={16}/> Dark</button><button className={data.theme === 'light' ? 'selected' : ''} onClick={() => update({theme:'light'})}><Sun size={16}/> Light</button></div></div>
      <button className="primary-btn full-btn" onClick={() => setShowSettings(false)}><Check size={16}/> Save settings</button>
    </div></div>}

    {selectedWeek !== null && <div className="modal-backdrop" onClick={() => setSelectedWeek(null)}><div className="modal" onClick={e => e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">WEEK {selectedWeek + 1}</span><h2>{selectedWeek < livedWeeks ? 'A week in your story' : 'A week still ahead'}</h2></div><button className="icon-btn" onClick={() => setSelectedWeek(null)}><X size={18}/></button></div><p className="modal-copy">Add a short memory, intention, or note for this week.</p><textarea rows={4} placeholder="What would you like to remember?" value={weekNote} onChange={e => setWeekNote(e.target.value)}/><button className="primary-btn full-btn" onClick={saveWeekNote}>Save week note</button></div></div>}
  </div>
}
