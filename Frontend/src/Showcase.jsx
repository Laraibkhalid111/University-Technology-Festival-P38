import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import { JudgingScene, ProgramScene, RankingScene, TeamScene } from './Scenes.jsx'
import { LineField } from './LineField.jsx'
import { useAutoplay } from './useAutoplay.js'

const SCENES = [
  { name: 'Program', tone: 'violet', text: 'See each day, venue by venue, and how many places are left.', Scene: ProgramScene },
  { name: 'Teams', tone: 'rose', text: 'Invite members, fill the roster and enter together.', Scene: TeamScene },
  { name: 'Judging', tone: 'amber', text: 'Three judges score design, impact and execution.', Scene: JudgingScene },
  { name: 'Ranking', tone: 'teal', text: 'The final ranking is published for everyone.', Scene: RankingScene },
]

// The large animated stage under the hero. It plays through four parts of the festival,
// with a pause button and a tab for each part.
function Showcase() {
  const play = useAutoplay(SCENES.length)
  const { tone, text, Scene } = SCENES[play.index]
  return (
    <section ref={play.ref} className="showcase" aria-label="How the festival works, in four scenes" data-tone={tone} data-running={play.running}>
      <div className="showcase__tabs">
        {SCENES.map(({ name }, index) => (
          <button type="button" key={name} aria-pressed={index === play.index} onClick={() => play.select(index)}>
            <span className="showcase__track">{index === play.index && <i onAnimationEnd={play.next} />}</span>{name}
          </button>
        ))}
        <button type="button" className="showcase__pause" onClick={play.toggle} aria-label={play.paused ? 'Play scenes' : 'Pause scenes'}>
          {play.paused ? <IconPlayerPlayFilled size={15} aria-hidden="true" /> : <IconPlayerPauseFilled size={15} aria-hidden="true" />}
        </button>
      </div>
      <div className="showcase__stage" aria-hidden="true">
        <LineField key={tone} seed={tone} lines={46} />
        <div className="showcase__scene" key={play.index}><Scene /></div>
      </div>
      <p className="showcase__caption"><span>{text}</span><small>Example data</small></p>
    </section>
  )
}

export default Showcase
