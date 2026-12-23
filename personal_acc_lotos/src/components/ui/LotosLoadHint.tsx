import { LotosMark } from './LotosMark'
import './LotosLoadHint.css'

type LotosLoadHintProps = {
  label: string
}

export function LotosLoadHint({ label }: LotosLoadHintProps) {
  return (
    <div className="lotos-load-hint" role="status" aria-live="polite">
      <LotosMark size={20} bloom className="lotos-load-hint__mark" />
      <span>{label}</span>
    </div>
  )
}
