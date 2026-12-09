import type { Rules } from '../data/types'
import { Field, Segmented, Stepper } from '../ui'

/** Thiết lập luật trước buổi: số lá chia, móm đánh trước hay cuối, móm nhân 2. */
export function RulesForm({ value, onChange, disabled }: { value: Rules; onChange: (r: Rules) => void; disabled?: boolean }) {
  const lose = value.cards * (value.momDouble ? 2 : 1)
  return (
    <fieldset disabled={disabled} className="m-0 flex min-w-0 flex-col gap-3.5 border-0 p-0">
      <Field group label="Số lá chia mỗi người" hint="Còn nguyên số lá này khi hết ván là móm.">
        <div className="w-40">
          <Stepper label="số lá chia" value={value.cards} min={1} max={20} onChange={(v) => onChange({ ...value, cards: v ?? 1 })} />
        </div>
      </Field>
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
    </fieldset>
  )
}
