import type { Exempt, Rules } from '../data/types'
import { momMul } from '../lib/bia'
import { Chip } from '../ui'

/** Nút "Ngoại lệ" cạnh tên người chơi; vàng khi người đó có ngoại lệ. */
export function ExemptButton({ name, ex, open, onClick, disabled }: { name: string; ex?: Exempt; open: boolean; onClick: () => void; disabled?: boolean }) {
  const has = !!(ex?.mom || ex?.clear)
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Ngoại lệ cho ${name}`}
      disabled={disabled}
      onClick={onClick}
      className={`h-11 shrink-0 rounded-md border px-2.5 text-[0.8235rem] font-semibold disabled:opacity-40 ${has ? 'border-amber-ink bg-amber-soft text-amber-ink' : 'border-edge-strong bg-card text-ink'}`}
    >
      Ngoại lệ{has ? ' •' : ''}
    </button>
  )
}

/** Hai nút bật/tắt riêng: không nhân hệ số móm, không nhân hệ số dọn bàn. */
export function ExemptPanel({ name, ex, rules, onFlip, note }: { name: string; ex?: Exempt; rules: Rules; onFlip: (k: keyof Exempt) => void; note?: string }) {
  return (
    <div className="flex flex-col gap-2 bg-felt-soft/50 px-4 pt-1 pb-3">
      <span className="text-[0.7647rem] text-muted">
        Riêng {name}: bấm luật nào thì luật đó không tính khi người này thua, và cả khi người này thắng.{note ? ` ${note}` : ''}
      </span>
      <div className="grid grid-cols-2 gap-2">
        <Chip active={!!ex?.mom} onClick={() => onFlip('mom')}>
          {ex?.mom ? 'Móm: không nhân' : `Móm: nhân ${momMul(rules)}`}
        </Chip>
        <Chip active={!!ex?.clear} onClick={() => onFlip('clear')}>
          {ex?.clear ? 'Dọn bàn: không nhân' : `Dọn bàn: nhân ${rules.clearMul ?? 1}`}
        </Chip>
      </div>
    </div>
  )
}
