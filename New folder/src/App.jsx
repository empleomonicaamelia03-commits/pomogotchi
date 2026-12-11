import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import Pet, { ACCESSORIES, CHARACTERS, STAGES, stageOf } from './Pet'


const MODES = { focus: { label: 'Focus', min: 25 }, short: { label: 'Break', min: 5 }, long: { label: 'Long break', min: 15 } }
const MOODS = ['😭', '😟', '😐', '🙂', '😄']
const THEMES = ['pink', 'teal', 'purple', 'lime']
const clamp = (n) => Math.max(0, Math.min(100, n))
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

function Auth() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [msg, setMsg] = useState('')
  const go = async (signUp) => {
    const creds = { email, password: pw }
    const { error } = signUp ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds)
    setMsg(error ? error.message : signUp ? 'Check your email to confirm your account.' : '')
  }
  return (
    <div className="card auth">
      <h1>PomoGotchi</h1>
      <p>Focus to grow your pet. Rest to play with it.</p>
      <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input placeholder="Password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <div className="row"><button onClick={() => go(false)}>Sign in</button><button className="ghost" onClick={() => go(true)}>Create account</button></div>
      {msg && <small>{msg}</small>}
    </div>
  )
}

function Home({ user }) {
  const [pet, setPet] = useState(null), [tasks, setTasks] = useState([]), [moods, setMoods] = useState([])
  const [mode, setMode] = useState('focus'), [left, setLeft] = useState(25 * 60), [running, setRunning] = useState(false)
  const [cycle, setCycle] = useState(0), [active, setActive] = useState(null), [title, setTitle] = useState(''), [pops, setPops] = useState([])
  const endAt = useRef(0), tick = useRef()
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    ;(async () => {
      let { data, error } = await supabase.from('pets').select('*').maybeSingle()
      if (!data && !error) ({ data, error } = await supabase.from('pets').insert({}).select().single())
      if (!data) return setLoadError('Could not load your pet: ' + (error?.message || 'unknown error'))
      const hrs = (Date.now() - new Date(data.updated_at)) / 36e5 
      data.hunger = clamp(data.hunger - Math.min(40, Math.floor(hrs * 2)))
      data.happiness = clamp(data.happiness - Math.min(30, Math.floor(hrs)))
      setPet(data)
      setTasks((await supabase.from('tasks').select('*').order('created_at')).data || [])
      setMoods((await supabase.from('moods').select('*').order('created_at', { ascending: false }).limit(7)).data || [])
    })()
  }, [])

  const patchPet = (p) => {
    const next = { ...p, updated_at: new Date().toISOString() }
    setPet((x) => ({ ...x, ...next }))
    supabase.from('pets').update(next).eq('user_id', user.id)
  }
  const switchTo = (m) => { setMode(m); setLeft(MODES[m].min * 60); setRunning(false) }
  const done = async () => {
    setRunning(false)
    if (mode !== 'focus') return switchTo('focus')
    const mins = MODES.focus.min
    supabase.from('sessions').insert({ minutes: mins, task_id: active })
    patchPet({ total_minutes: pet.total_minutes + mins, sessions: pet.sessions + 1, happiness: clamp(pet.happiness + 5) })
    const t = tasks.find((x) => x.id === active)
    if (t) {
      setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, pomodoros: x.pomodoros + 1 } : x)))
      supabase.from('tasks').update({ pomodoros: t.pomodoros + 1 }).eq('id', t.id)
    }
    const c = cycle + 1
    setCycle(c)
    switchTo(c % 4 === 0 ? 'long' : 'short')
  }
  tick.current = () => {
    const s = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000))
    setLeft(s)
    if (s === 0) done()
  }
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => tick.current(), 400)
    return () => clearInterval(id)
  }, [running])
  const start = () => { endAt.current = Date.now() + left * 1000; setRunning(true) }

  const care = (kind) => {
  const e = {
    feed: { hunger: 25, happiness: 5, icon: '🍓' },
    pet: { happiness: 10, icon: '🤗' },
    play: { happiness: 20, hunger: -10, icon: '⚽' },
  }[kind]
  patchPet({ happiness: clamp(pet.happiness + e.happiness), hunger: clamp(pet.hunger + (e.hunger || 0)) })
  const id = Math.random()
  setPops((b) => [...b, { id, icon: e.icon }])
  setTimeout(() => setPops((b) => b.filter((x) => x.id !== id)), 1200)
}

  const addTask = async (e) => {
    e.preventDefault()
    if (!title.trim()) return
    const { data } = await supabase.from('tasks').insert({ title: title.trim() }).select().single()
    if (data) { setTasks((t) => [...t, data]); setActive((a) => a || data.id) }
    setTitle('')
  }
  const toggle = (t) => { setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x))); supabase.from('tasks').update({ done: !t.done }).eq('id', t.id) }
  const remove = (t) => { setTasks((ts) => ts.filter((x) => x.id !== t.id)); supabase.from('tasks').delete().eq('id', t.id) }
  const logMood = async (mood) => {
    const { data } = await supabase.from('moods').insert({ mood }).select().single()
    if (data) setMoods((m) => [data, ...m].slice(0, 7))
  }

    if (!pet) return <div className="center">{loadError || 'Hatching…'}</div>
  const stage = stageOf(pet.total_minutes)
  const rename = () => { const n = prompt('Name your pal', pet.name); if (n?.trim()) patchPet({ name: n.trim() }) }
  const next = STAGES.find((s) => s.at > pet.total_minutes)
  const nextAcc = ACCESSORIES.find((a) => a.at > pet.total_minutes)
  const onBreak = mode !== 'focus'

  return (
    <div className="app" data-theme={pet.theme}>
      <header>
        <h1>PomoGotchi</h1>
        <div className="row">
          {THEMES.map((t) => <button key={t} aria-label={`${t} theme`} className={'dot ' + t + (pet.theme === t ? ' on' : '')} onClick={() => patchPet({ theme: t })} />)}
          <button className="ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      <main>
        <section className="card pal">
          <div className="stage">
            <Pet pet={pet} asleep={mode === 'focus' && running} />
            {pops.map((p) => <span key={p.id} className="pop">{p.icon}</span>)}
          </div>
          <h2>{pet.name} <small>{stage.name}</small> <button className="ghost mini" onClick={rename} aria-label="Rename pet">✏️</button></h2>
          <div className="row">
            {CHARACTERS.map((c) => (
              <button
                key={c.id}
                className={'pick' + ((pet.character || 'cat') === c.id ? ' on' : '')}
                onClick={() => patchPet({ character: c.id })}
                aria-label={`Choose ${c.label}`}
              >
                {c.icon}
              </button>
            ))}
          </div>
          <label>Hunger<progress max="100" value={pet.hunger} /></label>
          <label>Happiness<progress max="100" value={pet.happiness} /></label>
          <div className="row">
            {[['feed', '🍓 Feed'], ['pet', '🤗 Cuddle'], ['play', '⚽ Play']].map(([k, l]) => (
              <button key={k} disabled={!onBreak} onClick={() => care(k)}>{l}</button>
            ))}
          </div>
          <small>{onBreak ? 'Break time! Play with your pal.' : 'Your pal can play again on your next break.'}</small>
          <div className="chips">
            {ACCESSORIES.map((a) => <span key={a.id} className={'chip' + (pet.total_minutes >= a.at ? ' got' : '')}>{a.name}{pet.total_minutes < a.at && ` · ${a.at} min`}</span>)}
          </div>
          <small>{pet.total_minutes} focus min · {pet.sessions} pomodoros{next && ` · ${next.at - pet.total_minutes} min to ${next.name}`}{nextAcc && ` · ${nextAcc.at - pet.total_minutes} min to ${nextAcc.name.toLowerCase()}`}</small>
        </section>

        <section className="card timer">
          <div className="row tabs">{Object.entries(MODES).map(([k, v]) => <button key={k} className={mode === k ? '' : 'ghost'} onClick={() => switchTo(k)}>{v.label}</button>)}</div>
          <div className="clock">{fmt(left)}</div>
          <p>{active ? `Working on: ${tasks.find((t) => t.id === active)?.title}` : 'Pick a task to focus on'}</p>
          <div className="row">
            <button className="big" onClick={running ? () => setRunning(false) : start}>{running ? 'Pause' : 'Start'}</button>
            <button className="ghost" onClick={() => switchTo(mode)}>Reset</button>
          </div>
        </section>

        <section className="card side">
          <h2>Tasks</h2>
          <form onSubmit={addTask} className="row"><input placeholder="What are you working on?" value={title} onChange={(e) => setTitle(e.target.value)} /><button>Add</button></form>
          <ul>
            {tasks.length === 0 && <li className="empty">No tasks yet. Add your first one.</li>}
            {tasks.map((t) => (
              <li key={t.id} className={(t.id === active ? 'active ' : '') + (t.done ? 'done' : '')}>
                <input type="checkbox" checked={t.done} onChange={() => toggle(t)} aria-label="Done" />
                <span onClick={() => setActive(t.id)}>{t.title}</span>
                <small>🍅 {t.pomodoros}</small>
                <button className="x" onClick={() => remove(t)} aria-label="Delete task">×</button>
              </li>
            ))}
          </ul>
          <h2>How are you feeling?</h2>
          <div className="row moods">{MOODS.map((m, i) => <button key={i} className="ghost" onClick={() => logMood(i)}>{m}</button>)}</div>
          <div className="row history">{moods.map((m) => <span key={m.id} title={new Date(m.created_at).toLocaleString()}>{MOODS[m.mood]}</span>)}</div>
        </section>
      </main>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null), [ready, setReady] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])
  if (!ready) return null
  return session ? <Home user={session.user} key={session.user.id} /> : <div className="center" data-theme="pink"><Auth /></div>
}
