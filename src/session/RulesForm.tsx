import { useEffect, useState } from 'react'
import type { Rules } from '../data/types'
import { Field, Segmented, Stepper } from '../ui'

const digits = (s: string) => Number(s.replace(/\D/g, '').slice(0, 9)) || 0
const fmt = (v: number) => (v ? v.toLocaleString('vi-VN') : '')

/** Ô nhập tiền có dấu chấm nghìn. Gõ xong bấm ra ngoài hoặc Enter là lưu. */
export function MoneyInput({ value, onSave, label, placeholder = '0' }: { value: number; onSave: (v: number) => void; label: string; placeholder?: string }) {
  const [draft, setDraft] = useState(fmt(value))
  useEffect(() => setDraft(fmt(value)), [value])
  const commit = () => digits(draft) !== value && onSave(digits(draft))
  return (
    <div className="flex h-11 items-center rounded-lg border border-field bg-card pr-3 focus-within:border-felt focus-within:ring-2 focus-within:ring-felt-soft">
      <input
        aria-label={label}
        inputMode="numeric"
        className="h-full w-full min-w-0 rounded-lg bg-transparent px-3 text-[1rem] text-ink outline-none"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(fmt(digits(e.target.value)))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), commit())}
      />
      <span className="text-[0.8824rem] text-muted">đ</span>
    </div>
  )
}

/**
 * Thiết lập luật: số lá chia, quy đổi lá ra tiền, móm đánh trước hay cuối, móm nhân 2.
 * Luật khoá khi lưu ván đầu; riêng quy đổi thì sửa lúc nào cũng được.
 */
export function RulesForm({ value, onChange, disabled, rate, onRate }: { value: Rules; onChange: (r: Rules) => void; disabled?: boolean; rate?: number; onRate?: (v: number) => void }) {
  const lose = value.cards * (value.momDouble ? 2 : 1)
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <fieldset disabled={disabled} className="m-0 min-w-0 border-0 p-0">
          <Field group label="Số lá chia mỗi người">
            <Stepper label="số lá chia" value={value.cards} min={1} max={20} onChange={(v) => onChange({ ...value, cards: v ?? 1 })} />
          </Field>
        </fieldset>
        {onRate && (
          <Field group label="1 lá bằng">
            <MoneyInput label="1 lá bằng bao nhiêu tiền" value={rate ?? 0} onSave={onRate} placeholder="chưa quy đổi" />
          </Field>
        )}
      </div>
      <p className="m-0 -mt-1.5 text-[0.7647rem] text-muted">
        Còn nguyên số lá chia khi hết ván là móm.
        {onRate && (rate ? ` 1 lá = ${rate.toLocaleString('vi-VN')}đ, dùng để quy tiền bàn ra lá.` : ' Đặt giá 1 lá nếu muốn quy tiền bàn ra lá.')}
      </p>
      <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
        <Field group label="Ván sau, người móm đánh">
          <Segmented
            value={value.momFirst ? 'first' : 'last'}
            disabled={disabled}
            options={[
              { value: 'first', label: 'Ngay sau người thắng' },
              { value: 'last', label: 'Cuối cùng' },
            ]}
            onChange={(v) => onChange({ ...value, momFirst: v === 'first' })}
          />
        </Field>
        <Field group label="Móm nhân 2" hint={`Người móm mất ${lose} lá cho người thắng.`}>
          <Segmented
            value={value.momDouble ? 'x2' : 'x1'}
            disabled={disabled}
            options={[
              { value: 'x1', label: `Không, mất ${value.cards} lá` },
              { value: 'x2', label: `Có, mất ${value.cards * 2} lá` },
            ]}
            onChange={(v) => onChange({ ...value, momDouble: v === 'x2' })}
          />
        </Field>
        <Field group label="Dọn bàn nhân 3">
          <Segmented
            value={value.clearTriple ? 'x3' : 'no'}
            disabled={disabled}
            options={[
              { value: 'no', label: 'Không' },
              { value: 'x3', label: 'Có, nhân 3' },
            ]}
            onChange={(v) => onChange({ ...value, clearTriple: v === 'x3' })}
          />
        </Field>
      </fieldset>
    </div>
  )
}
