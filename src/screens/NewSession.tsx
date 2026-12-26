import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { GoogleButton } from '../AccountCard'
import { canCreateSession, useAccount } from '../data/account'
import { backend, useMyMember } from '../data/store'
import type { Chap, ChapRule, Club, Exempt, Rules } from '../data/types'
import { DEFAULT_RULES, MAX_PLAYERS, MIN_PLAYERS, newGroup, pruneChap, pruneChapMore, winBonus } from '../lib/bia'
import { defaultSessionTitle, today } from '../lib/dates'
import { ChapCard, ChapMoreCards } from '../session/Chap'
import { ExemptButton, ExemptPanel } from '../session/Exempt'
import { RulesForm } from '../session/RulesForm'
import { Avatar, Card, Empty, Field, inputCls, Row, Section } from '../ui'
import { clubBack, ClubLoader, FeltHeader } from './ClubParts'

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
  /** Ngoại lệ từng người: không nhân hệ số móm, không nhân hệ số dọn bàn. */
  const [exempt, setExempt] = useState<Record<string, Exempt>>({})
  /** Người đang mở phần chọn ngoại lệ. */
  const [opened, setOpened] = useState<string | null>(null)
  /** Luật chấp giữa những người đã chọn. */
  const [chap, setChap] = useState<Chap[]>([])
  const [chapMore, setChapMore] = useState<ChapRule[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const acc = useAccount()
  const myMember = useMyMember(club.id)

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : picked.length >= MAX_PLAYERS ? picked : [...picked, id]
    setPicked(next)
    // Bỏ người khỏi danh sách chơi thì bỏ luôn các cặp chấp của người đó.
    setChap((cur) => pruneChap(cur, next))
    setChapMore((cur) => pruneChapMore(cur, next))
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (picked.length < MIN_PLAYERS) return setErr(`Chọn ít nhất ${MIN_PLAYERS} người chơi.`)
    setBusy(true)
    setErr('')
    try {
      // Chỉ giữ ngoại lệ của người có chơi và có bật ít nhất một luật.
      const ex = Object.fromEntries(
        picked.flatMap((p) => {
          const e = exempt[p]
          return e?.mom || e?.clear ? [[p, { ...(e.mom ? { mom: true } : {}), ...(e.clear ? { clear: true } : {}) }]] : []
        }),
      )
      const players = picked.map((id) => club.members.find((m) => m.id === id)!).filter(Boolean)
      const id = await backend.createSession(club.id, {
        date,
        // Để trống thì tự đặt tên theo ngày của buổi: "Thứ Sáu 11/12".
        title: title.trim() || defaultSessionTitle(date),
        place: place.trim(),
        rules: { ...rules, ...(Object.keys(ex).length ? { exempt: ex } : {}), ...(chap.length ? { chap: pruneChap(chap, picked) } : {}), ...(chapMore.length ? { chapMore: pruneChapMore(chapMore, picked) } : {}) },
        ...(rate ? { rate } : {}),
        ...(club.defaults?.split || club.defaults?.mode ? { fee: { amount: 0, payer: null, split: club.defaults.split ?? 'equal', mode: club.defaults.mode ?? 'cash' } } : {}),
        groups: [newGroup('A', 'Bàn', players)],
        ended: false,
      }, club.members.find((m) => m.id === myMember)?.name)
      nav(`/g/${club.id}/b/${id}`, { replace: true })
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  // Chỉ có mã mời: xem được nhóm nhưng không tạo buổi. Cần đăng nhập Google.
  if (!canCreateSession(acc))
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <FeltHeader back={{ to: clubBack(club.id), label: club.name }} title="Thêm buổi chơi" />
        <main className="flex flex-col gap-3.5 px-5 pt-4 pb-10">
          <Empty title="Cần đăng nhập Google">Vào nhóm bằng mã mời thì chỉ xem được. Đăng nhập Google để tạo buổi chơi; buổi mình tạo thì mình ghi ván, sửa, kết thúc được.</Empty>
          <GoogleButton />
        </main>
      </div>
    )
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: clubBack(club.id), label: club.name }} title="Thêm buổi chơi" />
      <form onSubmit={create} className="flex flex-col gap-5 px-5 pt-4 pb-10">
        <Section title="Thông tin buổi">
          <Card className="flex flex-col gap-3.5 p-4">
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ngày chơi">
                  <input type="date" required className={inputCls} value={date} onChange={(e) => setDate(e.target.value || today())} />
                </Field>
                <Field label="Tên buổi">
                  <input className={`${inputCls} min-w-0`} value={title} maxLength={80} placeholder={defaultSessionTitle(date)} onChange={(e) => setTitle(e.target.value)} />
                </Field>
              </div>
              <p className="m-0 text-[0.7647rem] text-muted">Chơi nhiều bàn cùng lúc thì thêm mỗi bàn một buổi, ví dụ Bàn 1, Bàn 2.</p>
            </div>
            <Field label="Địa điểm">
              <input className={inputCls} value={place} maxLength={80} placeholder="Ví dụ: CLB Phương Nam" onChange={(e) => setPlace(e.target.value)} />
            </Field>
          </Card>
        </Section>

        <Section title="Luật chơi" right="theo luật nhóm · sửa được trong buổi">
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
                  const ex = exempt[m.id] ?? {}
                  const open = on && opened === m.id
                  const flip = (k: keyof Exempt) => setExempt((cur) => ({ ...cur, [m.id]: { ...cur[m.id], [k]: !cur[m.id]?.[k] } }))
                  return (
                    <div key={m.id} className="border-b border-hairline last:border-b-0">
                    <Row className="border-b-0">
                      <Avatar p={m} size={28} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">{m.name}</span>
                        {on && (
                          <span className="text-[0.7647rem] text-muted">
                            {[`đánh thứ ${order}`, ex.mom ? 'móm không nhân' : '', ex.clear ? 'dọn bàn không nhân' : ''].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </span>
                      {on && <ExemptButton name={m.name} ex={ex} open={open} onClick={() => setOpened(open ? null : m.id)} />}
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${m.name} chơi`}
                        disabled={full}
                        onClick={() => toggle(m.id)}
                        className={`h-11 min-w-11 shrink-0 rounded-md border px-3 text-[0.8235rem] font-semibold disabled:opacity-40 ${on ? 'felt border-felt text-white' : 'border-edge-strong bg-card text-ink'}`}
                      >
                        {on ? '✓ Chơi' : 'Chơi'}
                      </button>
                    </Row>
                    {open && <ExemptPanel name={m.name} ex={ex} rules={rules} onFlip={flip} />}
                    </div>
                  )
                })}
              </Card>
              <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Bấm theo thứ tự đánh ván đầu; vào ván vẫn đổi được bằng ↑↓.</p>
            </>
          )}
        </Section>

        {picked.length >= MIN_PLAYERS && <ChapCard players={picked.map((id) => club.members.find((m) => m.id === id)!).filter(Boolean)} value={chap} onChange={setChap} />}
        {picked.length >= MIN_PLAYERS && <ChapMoreCards players={picked.map((id) => club.members.find((m) => m.id === id)!).filter(Boolean)} value={chapMore} onChange={setChapMore} bonus={winBonus(rules)} />}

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
