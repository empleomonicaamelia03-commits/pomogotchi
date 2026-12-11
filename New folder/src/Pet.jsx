export const ACCESSORIES = [
  { id: 'bow', name: 'Bow', at: 25 }, { id: 'glasses', name: 'Glasses', at: 75 },
  { id: 'crown', name: 'Crown', at: 150 }, { id: 'scarf', name: 'Scarf', at: 300 },
  { id: 'orbit', name: 'Sparkle ring', at: 500 },
]
export const STAGES = [
  { name: 'Baby', at: 0, s: 0.7 }, { name: 'Kid', at: 50, s: 0.85 },
  { name: 'Teen', at: 200, s: 1 }, { name: 'Grown-up', at: 500, s: 1.1 },
]
export const CHARACTERS = [
  { id: 'cat', label: 'Cat', icon: '🐱' }, { id: 'bunny', label: 'Bunny', icon: '🐰' },
  { id: 'bear', label: 'Bear', icon: '🐻' }, { id: 'dog', label: 'Puppy', icon: '🐶' },
  { id: 'panda', label: 'Panda', icon: '🐼' }, { id: 'fox', label: 'Fox', icon: '🦊' },
  { id: 'frog', label: 'Frog', icon: '🐸' }, { id: 'chick', label: 'Chick', icon: '🐥' },
]
export const stageOf = (m) => [...STAGES].reverse().find((s) => m >= s.at)

export default function Pet({ pet, asleep }) {
  const m = pet.total_minutes
  const char = CHARACTERS.find((c) => c.id === pet.character) || CHARACTERS[0]
  const has = (id) => m >= ACCESSORIES.find((a) => a.id === id).at
  const { s } = stageOf(m)
  const sad = pet.happiness < 30 || pet.hunger < 25
  const happy = pet.happiness > 60 && !sad
  const mood = asleep ? '💤' : sad ? '💧' : happy ? '✨' : ''
  return (
    <div className={'pet' + (asleep ? '' : ' bob')} style={{ '--s': s }} role="img" aria-label={char.label}>
      {has('orbit') && (
        <div className="orbit">
          <span style={{ top: 0, left: '50%' }}>✨</span>
          <span style={{ bottom: '10%', left: '8%' }}>✨</span>
          <span style={{ bottom: '10%', right: '8%' }}>✨</span>
        </div>
      )}
      <div className="animal">
        {char.icon}
        {has('glasses') && <span className="acc glasses">🕶️</span>}
        {has('scarf') && <span className="acc scarf">🧣</span>}
        {has('bow') && <span className="acc bow">🎀</span>}
        {has('crown') && <span className="acc crown">👑</span>}
      </div>
      {mood && <span className="mood">{mood}</span>}
    </div>
  )
}