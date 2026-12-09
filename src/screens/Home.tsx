import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { backend, recentSessions, remember } from '../data/store'
import type { Rules } from '../data/types'
import { DEFAULT_RULES, MAX_PLAYERS, MIN_PLAYERS, newGroup } from '../lib/bia'
import { firebaseEnabled } from '../lib/firebase'
import { RulesForm } from '../session/RulesForm'
import { Avatar, Card, Empty, Field, inputCls, PlayingCard, Section } from '../ui'

/** Hai lá bài xoè và hai viên bi trên mặt nỉ. */
function HeaderArt() {
  return (
    <div className="relative h-[78px] w-[104px] shrink-0" aria-hidden="true">
      <span className="absolute top-0 left-1 origin-bottom -rotate-12">
        <PlayingCard value={10} size={40} />
      </span>
      <span className="absolute top-1 left-8 origin-bottom rotate-6">
        <PlayingCard value={2} size={40} />
      </span>
      <span className="absolute right-0 bottom-0">
        <Avatar p={{ name: '1', color: '#f2c21b' }} size={28} />
      </span>
      <span className="absolute right-6 bottom-[-4px]">
        <Avatar p={{ name: '3', color: '#c8202f' }} size={24} />
      </span>
    </div>
  )
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const viDate = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '')
const names = (s: string) => s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean)

export function Home() {
  const nav = useNavigate()
  const [title, setTitle] = useState('')
  const [place, setPlace] = useState('')
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES)
  const [a, setA] = useState('')
  const [twoGroups, setTwoGroups] = useState(false)
  const [b, setB] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const recent = recentSessions()

  const lists = twoGroups ? [names(a), names(b)] : [names(a)]
  const bad = lists.findIndex((l) => l.length < MIN_PLAYERS || l.length > MAX_PLAYERS)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (bad >= 0) return setErr(`Nhóm ${bad ? 'B' : 'A'} cần từ ${MIN_PLAYERS} đến ${MAX_PLAYERS} người.`)
    setBusy(true)
    setErr('')
    try {
      const date = today()
      const t = title.trim() || `Buổi ${viDate(date)}`
      const id = await backend.create({ title: t, place: place.trim(), date, rules, groups: lists.map((l, i) => newGroup(i ? 'B' : 'A', `Nhóm ${i ? 'B' : 'A'}`, l)) })
      remember(id, t, date)
      nav(`/b/${id}`)
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="felt flex items-end gap-3 px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-5 text-white">
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="display m-0 text-[2.2rem] leading-none font-bold">Sổ ván bi-a bài</h1>
          <p className="m-0 mt-1.5 text-[0.8824rem] text-[#cfe3d7]">Tự xếp thứ tự đánh, tự cộng lá cho cả nhóm.</p>
        </div>
        <HeaderArt />
      </header>
      <div className="rail" />
      <main className="flex flex-col gap-5 px-5 pt-5 pb-10">
        <Section title="Vào buổi đang chơi">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (/^\d{6}$/.test(code)) nav(`/b/${code}`)
            }}
          >
            <input className={inputCls} inputMode="numeric" maxLength={6} placeholder="Mã mời 6 số" aria-label="Mã mời" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary w-28! shrink-0" disabled={code.length !== 6}>
              Vào
            </button>
          </form>
        </Section>

        {recent.length > 0 && (
          <Section title="Buổi gần đây">
            <Card className="overflow-hidden">
              {recent.map((r) => (
                <Link key={r.id} to={`/b/${r.id}`} className="flex min-h-[3.5294rem] items-center gap-3 border-b border-hairline px-4 py-2 text-ink no-underline last:border-b-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">{r.title}</span>
                    <span className="text-[0.7941rem] text-muted">
                      {viDate(r.date)} · mã {r.id}
                    </span>
                  </span>
                  <span className="text-muted">›</span>
                </Link>
              ))}
            </Card>
          </Section>
        )}

        <form onSubmit={create} className="flex flex-col gap-5">
          <Section title="Tạo buổi mới">
            <Card className="flex flex-col gap-3.5 p-4">
              <Field label="Tên buổi">
                <input className={inputCls} value={title} maxLength={80} placeholder={`Buổi ${viDate(today())}`} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label="Nơi chơi">
                <input className={inputCls} value={place} maxLength={80} placeholder="Ví dụ: Bàn 7" onChange={(e) => setPlace(e.target.value)} />
              </Field>
            </Card>
          </Section>

          <Section title="Luật chơi" right="khoá khi lưu ván đầu">
            <Card className="p-4">
              <RulesForm value={rules} onChange={setRules} />
            </Card>
          </Section>

          <Section title="Người chơi" right={`${MIN_PLAYERS} đến ${MAX_PLAYERS} người mỗi nhóm`}>
            <Card className="flex flex-col gap-3.5 p-4">
              <Field label="Nhóm A" hint={`${names(a).length} người · mỗi dòng một tên, theo thứ tự đánh ván đầu`}>
                <textarea className={`${inputCls} h-32 py-2.5`} value={a} onChange={(e) => setA(e.target.value)} placeholder={'Tùng\nHải\nMinh'} />
              </Field>
              {twoGroups ? (
                <Field label="Nhóm B" hint={`${names(b).length} người`}>
                  <textarea className={`${inputCls} h-28 py-2.5`} value={b} onChange={(e) => setB(e.target.value)} placeholder={'Nam\nQuân'} />
                </Field>
              ) : (
                <button type="button" className="btn-secondary" onClick={() => setTwoGroups(true)}>
                  Thêm nhóm B
                </button>
              )}
            </Card>
          </Section>

          {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{err}</p>}
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Đang tạo…' : 'Tạo buổi và lấy mã mời'}
          </button>
          {!firebaseEnabled && <Empty title="Đang chạy trên máy này">Chưa cấu hình Firebase nên dữ liệu chỉ lưu trên máy này, chưa chia sẻ mã mời cho máy khác được.</Empty>}
        </form>
      </main>
    </div>
  )
}
