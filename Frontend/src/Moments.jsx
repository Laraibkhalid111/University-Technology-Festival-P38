import { useState } from 'react'
import { IconPlus } from '@tabler/icons-react'
import maker from './media/maker.avif'
import stage from './media/stage.avif'
import team from './media/team.avif'
import workshop from './media/workshop.avif'

const MOMENTS = [
  { image: workshop, title: 'Workshops', tone: 'amber', text: 'Learn by doing in a small room. You enter on your own.' },
  { image: team, title: 'Competitions', tone: 'violet', text: 'Three to five people, one team and one shared entry.' },
  { image: maker, title: 'Judging', tone: 'teal', text: 'Three judges score design, impact and execution.' },
  { image: stage, title: 'Final ranking', tone: 'rose', text: 'Every published result can be read by everyone.' },
]

// Four photographs in a row. The open one is wide; pointing at, focusing or pressing another opens it.
function Moments() {
  const [open, setOpen] = useState(0)
  return (
    <div className="moments reveal">
      {MOMENTS.map(({ image, title, text, tone }, index) => (
        <button type="button" key={title} className="moment" data-tone={tone} aria-expanded={index === open}
          onMouseEnter={() => setOpen(index)} onFocus={() => setOpen(index)} onClick={() => setOpen(index)}>
          <img src={image} alt="" loading="lazy" width="1200" height="900" />
          <span className="moment__icon" aria-hidden="true"><IconPlus size={18} stroke={1.8} /></span>
          <span className="moment__text"><b>{title}</b><span>{text}</span></span>
        </button>
      ))}
    </div>
  )
}

export default Moments
