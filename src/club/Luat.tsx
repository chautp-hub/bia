import { useState } from 'react'
import { backend } from '../data/store'
import type { Club, ClubDefaults } from '../data/types'
import { DEFAULT_RULES } from '../lib/bia'
import { RulesForm } from '../session/RulesForm'
import { Card, Empty, Field, Section, Segmented } from '../ui'

const BASE: ClubDefaults = { rules: DEFAULT_RULES, rate: 0, split: 'equal', mode: 'cash' }

/** Luật mặc định của nhóm: mỗi buổi mới tự lấy theo, trong buổi vẫn sửa riêng được. Chỉ chủ nhóm sửa. */
export function Luat({ club, isAdmin }: { club: Club; isAdmin: boolean }) {
  const saved: ClubDefaults = { ...BASE, ...club.defaults }
  const [draft, setDraft] = useState<ClubDefaults | null>(null)
  const [msg, setMsg] = useState('')
  const v = draft ?? saved
  const set = (next: Partial<ClubDefaults>) => {
    setMsg('')
    setDraft({ ...v, ...next })
  }

  async function save() {
    if (!draft) return
    try {
      await backend.mutateClub(club.id, (c) => ({ ...c, defaults: { rules: draft.rules, rate: Math.round(draft.rate ?? 0), split: draft.split ?? 'equal', mode: draft.mode ?? 'cash' } }))
      setDraft(null)
      setMsg('Đã lưu. Các buổi thêm từ giờ sẽ theo luật này.')
    } catch (e) {
      setMsg((e as Error).message === 'denied' || /permission/i.test((e as Error).message) ? 'Máy này không có quyền sửa luật nhóm.' : (e as Error).message)
    }
  }

  return (
    <>
      <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Mỗi buổi mới tự lấy luật này. Trong buổi vẫn sửa riêng được trước khi lưu ván đầu.</p>
      {!isAdmin && <Empty title="Chỉ xem">Chỉ chủ nhóm sửa được luật nhóm.</Empty>}

      <Section title="Luật đánh">
        <Card className="p-4">
          <RulesForm value={v.rules} onChange={(rules) => set({ rules })} disabled={!isAdmin} rate={v.rate} onRate={isAdmin ? (rate) => set({ rate }) : undefined} />
        </Card>
      </Section>

      <Section title="Tiền bàn">
        <Card className="flex flex-col gap-3.5 p-4">
          <Field label="Góp tiền bàn bằng" group>
            <Segmented
              value={v.mode ?? 'cash'}
              disabled={!isAdmin}
              options={[
                { value: 'cash', label: 'Tiền mặt' },
                { value: 'la', label: 'Quy ra lá' },
              ]}
              onChange={(mode) => set({ mode })}
            />
          </Field>
          <Field label="Cách chia" group>
            <Segmented
              value={v.split ?? 'equal'}
              disabled={!isAdmin}
              options={[
                { value: 'equal', label: 'Chia đều' },
                { value: 'games', label: 'Theo số ván' },
              ]}
              onChange={(split) => set({ split })}
            />
          </Field>
        </Card>
      </Section>

      {msg && <p className="m-0 px-0.5 text-[0.8235rem] text-muted">{msg}</p>}
      {isAdmin && (
        <div className="flex gap-2">
          <button className="btn-primary" disabled={!draft} onClick={() => void save()}>
            Lưu luật nhóm
          </button>
          {draft && (
            <button className="btn-secondary w-24! shrink-0" onClick={() => setDraft(null)}>
              Huỷ
            </button>
          )}
        </div>
      )}
    </>
  )
}
