import { type BoxMark, columnsFor, type DamageBoxesProps, type PortraitCardProps, type SceneTitleProps, type Signature, type VeilProps } from '../../../../src/faces/index'
import { initials, StoryText } from '../../../../src/ui'
import './signature.css'

const LEAVES: Record<BoxMark, string> = { EMPTY: '', LIGHTER: 'M4 20Q12 2 20 4', GRAVER: 'M4 20Q12 2 20 4Q22 18 4 20ZM4 4L20 20' }

const Leaf = ({ mark }: { mark: BoxMark }) => <svg viewBox="0 0 24 24" className="hedge-leaf" data-mark={mark} aria-hidden="true"><path d={LEAVES[mark]} /></svg>

const DamageBoxes = ({ boxes, legend, onPress }: DamageBoxesProps) => (
  <div className="hedge-track">
    <div className="hedge-row" aria-hidden={onPress ? undefined : true} style={{ gridTemplateColumns: `repeat(${onPress ? 2 : columnsFor(boxes.length)}, minmax(0, 1fr))` }}>
      {boxes.map(({ mark, name, label }, index) => onPress
        ? <button key={index} type="button" aria-label={label} aria-pressed={mark !== 'EMPTY'} onClick={() => onPress(index + 1)}>{name || index + 1}</button>
        : <Leaf key={index} mark={mark} />)}
    </div>
    {legend.length > 0 && <p>{legend.map(({ mark, word, count }) => <span key={mark}><Leaf mark={mark} />{count} {word}</span>)}</p>}
  </div>
)

const PortraitCard = ({ name }: PortraitCardProps) => <span className="hedge-card">{initials(name)}</span>

const SceneTitle = ({ name, place, reading }: SceneTitleProps) => (
  <div className="hedge-title">
    <h1><StoryText or="A place without a name">{name}</StoryText></h1>
    <p>{place && <StoryText>{place}</StoryText>}{place && reading && '. '}{reading}</p>
  </div>
)

const Veil = ({ tone, brought }: VeilProps) => <div className="hedge-veil" data-tone={tone} data-brought={brought} />

export const signature: Signature = { DamageBoxes, PortraitCard, SceneTitle, Veil }
