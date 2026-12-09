import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { backend } from '../data/store'
import type { Club, Rules } from '../data/types'
import { DEFAULT_RULES, MAX_PLAYERS, MIN_PLAYERS, newGroup } from '../lib/bia'
import { today, viDate } from '../lib/dates'
import { RulesForm } from '../session/RulesForm'
import { Avatar, Card, Empty, Field, inputCls, Row, Section } from '../ui'
import { ClubLoader, FeltHeader } from './ClubParts'

/** Một buổi = một bàn. Chơi nhiều bàn cùng lúc thì thêm nhiều buổi cùng ngày. */
function Body({ club }: { club: Club }) {
  const nav = useNavigate()
  const [date, setDate] = useState(today())
  const [title, setTitle] = useState('')
  const [place, setPlace] = useState('')
  const [rules, setRules] = useState<Rules>(club.defaults?.rules ?? DEFAULT_RULES)
  const [rate, setRate] = useState(club.defaults?.rate ?? 0)
  /** Người đã chọn theo thứ tự bấm: thứ tự này là thứ tự đánh ván đầu. */
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_PLAYERS ? cur : [...cur, id]))

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (picked.length < MIN_PLAYERS) return setErr(`Chọn ít nhất ${MIN_PLAYERS} người chơi.`)
    setBusy(true)
    setErr('')
    try {
      const players = picked.map((id) => club.members.find((m) => m.id === id)!).filter(Boolean)
      const id = await backend.createSession(club.id, {
        date,
        title: title.trim() || `Buổi ${viDate(date)}`,
        place: place.trim(),
        rules,
        ...(rate ? { rate } : {}),
        ...(club.defaults?.split || club.defaults?.mode ? { fee: { amount: 0, payer: null, split: club.defaults.split ?? 'equal', mode: club.defaults.mode ?? 'cash' } } : {}),
        groups: [newGroup('A', 'Bàn', players)],
        ended: false,
      })
      nav(`/g/${club.id}/b/${id}`, { replace: true })
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: `/g/${club.id}`, label: club.name }} title="Thêm buổi chơi" />
      <form onSubmit={create} className="flex flex-col gap-5 px-5 pt-4 pb-10">
        <Section title="Thông tin buổi">
          <Card className="flex flex-col gap-3.5 p-4">
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ngày chơi">
                  <input type="date" required className={inputCls} value={date} onChange={(e) => setDate(e.target.value || today())} />
                </Field>
                <Field label="Tên buổi">
                  <input className={`${inputCls} min-w-0`} value={title} maxLength={80} placeholder={`Buổi ${viDate(date).slice(0, 5)}`} onChange={(e) => setTitle(e.target.value)} />
                </Field>
              </div>
              <p className="m-0 text-[0.7647rem] text-muted">Chơi nhiều bàn cùng lúc thì thêm mỗi bàn một buổi, ví dụ Bàn 1, Bàn 2.</p>
            </div>
            <Field label="Địa điểm">
              <input className={inputCls} value={place} maxLength={80} placeholder="Ví dụ: CLB Phương Nam" onChange={(e) => setPlace(e.target.value)} />
            </Field>
          </Card>
        </Section>

        <Section title="Luật chơi" right="theo luật nhóm · khoá khi lưu ván đầu">
          <Card className="p-4">
            <RulesForm value={rules} onChange={setRules} rate={rate} onRate={setRate} />
          </Card>
        </Section>

        <Section title="Người chơi" right={`${picked.length}/${MAX_PLAYERS} · ít nhất ${MIN_PLAYERS}`}>
          {club.members.length === 0 ? (
            <Empty title="Nhóm chưa có thành viên">
              Thêm thành viên ở tab <Link to={`/g/${club.id}/thanh-vien`}>Thành viên</Link> trước nhé.
            </Empty>
          ) : (
            <>
              <Card className="overflow-hidden">
                {club.members.map((m) => {
                  const order = picked.indexOf(m.id) + 1
                  const on = order > 0
                  const full = !on && picked.length >= MAX_PLAYERS
                  return (
                    <Row key={m.id}>
                      <Avatar p={m} size={28} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">{m.name}</span>
                        {on && <span className="text-[0.7647rem] text-muted">đánh thứ {order}</span>}
                      </span>
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${m.name} chơi`}
                        disabled={full}
                        onClick={() => toggle(m.id)}
                        className={`h-9 min-w-11 shrink-0 rounded-md border px-3 text-[0.8235rem] font-semibold disabled:opacity-40 ${on ? 'felt border-felt text-white' : 'border-edge-strong bg-card text-ink'}`}
                      >
                        {on ? '✓ Chơi' : 'Chơi'}
                      </button>
                    </Row>
                  )
                })}
              </Card>
              <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Bấm theo thứ tự đánh ván đầu; vào ván vẫn đổi được bằng ↑↓.</p>
            </>
          )}
        </Section>

        {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{err}</p>}
        <button className="btn-primary" disabled={busy || club.members.length === 0}>
          {busy ? 'Đang tạo…' : `Bắt đầu buổi · ${picked.length} người`}
        </button>
      </form>
    </div>
  )
}

export function NewSession() {
  return <ClubLoader>{({ club }) => <Body club={club} />}</ClubLoader>
}
