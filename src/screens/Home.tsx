import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { backend, newId, recentClubs, remember } from '../data/store'
import type { Player } from '../data/types'
import { newMember } from '../lib/bia'
import { firebaseEnabled } from '../lib/firebase'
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

const names = (s: string) => [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))]

export function Home() {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [list, setList] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const recent = recentClubs()

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setErr('Đặt tên cho nhóm nhé.')
    setBusy(true)
    setErr('')
    try {
      const members = names(list).reduce<Player[]>((acc, x) => [...acc, newMember(acc, x.slice(0, 30), newId())], [])
      const id = await backend.createClub({ name: n, members })
      remember(id, n)
      nav(`/g/${id}`)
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
        {recent.length > 0 && (
          <Section title="Nhóm của bạn">
            <Card className="overflow-hidden">
              {recent.map((r) => (
                <Link key={r.id} to={`/g/${r.id}`} className="flex min-h-[3.5294rem] items-center gap-3 border-b border-hairline px-4 py-2 text-ink no-underline last:border-b-0">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9412rem] font-semibold">{r.name}</span>
                    <span className="text-[0.7941rem] text-muted">mã {r.id}</span>
                  </span>
                  <span className="text-muted">›</span>
                </Link>
              ))}
            </Card>
          </Section>
        )}

        <Section title="Vào nhóm bằng mã mời">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (/^\d{6}$/.test(code)) nav(`/g/${code}`)
            }}
          >
            <input className={inputCls} inputMode="numeric" maxLength={6} placeholder="Mã mời 6 số" aria-label="Mã mời" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary w-28! shrink-0" disabled={code.length !== 6}>
              Vào
            </button>
          </form>
        </Section>

        <form onSubmit={create} className="flex flex-col gap-3">
          <Section title="Tạo nhóm chơi mới" right="bạn là quản trị">
            <Card className="flex flex-col gap-3.5 p-4">
              <Field label="Tên nhóm">
                <input className={inputCls} value={name} maxLength={60} placeholder="Ví dụ: Bi-a Thứ Sáu" onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Thành viên" hint={`${names(list).length} người · mỗi dòng một tên, thêm bớt sau ở mục Quản trị`}>
                <textarea className={`${inputCls} h-32 py-2.5`} value={list} onChange={(e) => setList(e.target.value)} placeholder={'Tùng\nHải\nMinh'} />
              </Field>
            </Card>
          </Section>
          {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{err}</p>}
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Đang tạo…' : 'Tạo nhóm và lấy mã mời'}
          </button>
          {!firebaseEnabled && <Empty title="Đang chạy trên máy này">Chưa cấu hình Firebase nên dữ liệu chỉ lưu trên máy này, chưa chia sẻ mã mời cho máy khác được.</Empty>}
        </form>
      </main>
    </div>
  )
}
