import { useState } from 'react'
import { useNavigate } from 'react-router'
import { GoogleButton } from '../AccountCard'
import { useAccount } from '../data/account'
import { backend, newId, remember } from '../data/store'
import type { Player } from '../data/types'
import { newMember } from '../lib/bia'
import { Card, Field, inputCls, Section } from '../ui'
import { FeltHeader } from './ClubParts'

const names = (s: string) => [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))]

/** Tạo nhóm chơi mới: máy tạo là quản trị. */
export function CreateClub() {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [list, setList] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const acc = useAccount()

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
      nav(`/g/${id}`, { replace: true })
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }

  if (!acc?.google)
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title="Tạo nhóm mới" />
        <div className="flex flex-col gap-3 px-5 pt-4 pb-10">
          <p className="m-0 text-[0.8824rem] text-muted">Cần đăng nhập Google để tạo nhóm. Bạn sẽ là chủ nhóm. Người khác vào nhóm chỉ cần link mời, không phải đăng nhập.</p>
          <GoogleButton />
        </div>
      </div>
    )

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: '/', label: 'Các nhóm' }} title="Tạo nhóm mới" sub={`Chủ nhóm: ${acc.name}`} />
      <form onSubmit={create} className="flex flex-col gap-4 px-5 pt-4 pb-10">
        <Section title="Thông tin nhóm">
          <Card className="flex flex-col gap-3.5 p-4">
            <Field label="Tên nhóm">
              <input autoFocus className={inputCls} value={name} maxLength={60} placeholder="Ví dụ: Bi-a Thứ Sáu" onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Thành viên" hint={`${names(list).length} người · mỗi dòng một tên, thêm bớt sau ở mục Quản trị`}>
              <textarea className={`${inputCls} h-40 py-2.5`} value={list} onChange={(e) => setList(e.target.value)} placeholder={'Tùng\nHải\nMinh'} />
            </Field>
          </Card>
        </Section>
        {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{err}</p>}
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Đang tạo…' : 'Tạo nhóm và lấy link mời'}
        </button>
      </form>
    </div>
  )
}
