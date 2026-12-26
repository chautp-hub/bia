import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSuperAdmin } from '../data/account'
import { backend } from '../data/store'
import type { Club } from '../data/types'
import { Card, Empty, Section } from '../ui'
import { FeltHeader } from './ClubParts'

const day = (t: number) => new Date(t).toLocaleDateString('vi-VN')

/** Một nhóm trong danh sách: tên, mã, chủ nhóm, số người; nhóm đã xoá có nút Khôi phục và Xoá hẳn. */
function ClubRow({ c, onChanged }: { c: Club; onChanged: () => void }) {
  const [ask, setAsk] = useState(false)
  const [err, setErr] = useState('')
  const run = (work: Promise<void>) => {
    setErr('')
    work.then(onChanged).catch((e: Error) => setErr(e.message))
  }
  return (
    <div className="flex flex-col gap-2 border-b border-hairline px-4 py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{c.name}</span>
          <span className="text-[0.7647rem] text-muted">
            {[`mã ${c.id}`, c.ownerName ? `chủ nhóm ${c.ownerName}` : '', `${c.members.length} thành viên`, `${c.uids.length} máy`].filter(Boolean).join(' · ')}
          </span>
          {c.deletedAt && <span className="text-[0.7647rem] text-danger">Đã xoá ngày {day(c.deletedAt)}</span>}
        </span>
        {!c.deletedAt && (
          <Link to={`/g/${c.id}`} className="shrink-0 px-2 py-2 text-[0.8235rem] font-semibold text-felt-ink no-underline">
            Mở ›
          </Link>
        )}
      </div>
      {c.deletedAt &&
        (ask ? (
          <div className="flex flex-col gap-2 rounded-lg bg-amber-soft p-3">
            <span className="text-[0.8235rem] text-amber-ink">Xoá hẳn nhóm {c.name}? Mọi buổi chơi, công nợ, mã mời của nhóm mất luôn, không lấy lại được.</span>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setAsk(false)}>
                Không xoá
              </button>
              <button type="button" className="btn-primary flex-1 bg-danger!" onClick={() => run(backend.purgeClub(c.id))}>
                Xoá hẳn
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button type="button" className="btn-secondary h-11! flex-1" onClick={() => run(backend.restoreClub(c.id))}>
              Khôi phục
            </button>
            <button type="button" className="btn-secondary h-11! flex-1 text-danger!" onClick={() => setAsk(true)}>
              Xoá hẳn
            </button>
          </div>
        ))}
      {err && <span className="text-[0.8235rem] text-danger">{err}</span>}
    </div>
  )
}

/** Super Admin: mọi nhóm của app; nhóm đã xoá thì khôi phục hoặc xoá hẳn. */
export function TatCaNhom() {
  const superAdmin = useSuperAdmin()
  const [clubs, setClubs] = useState<Club[] | null>(null)
  const [err, setErr] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!superAdmin) return
    let alive = true
    backend
      .listClubs()
      .then((list) => alive && setClubs(list.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0) || a.name.localeCompare(b.name, 'vi'))))
      .catch((e: Error) => alive && setErr(e.message))
    return () => {
      alive = false
    }
  }, [superAdmin, tick])
  const reload = () => setTick((t) => t + 1)
  const deleted = clubs?.filter((c) => c.deletedAt) ?? []
  const live = clubs?.filter((c) => !c.deletedAt) ?? []

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: '/thong-bao', label: 'Setting' }} title="Tất cả nhóm" sub="Chỉ Super Admin thấy trang này" />
      <main className="flex flex-col gap-4 px-5 pt-4 pb-10">
        {!superAdmin ? (
          <Empty title="Chỉ Super Admin">Trang này chỉ dành cho Super Admin của app.</Empty>
        ) : err ? (
          <Empty title="Không tải được danh sách nhóm">{err}</Empty>
        ) : !clubs ? (
          <p className="m-0 text-[0.8235rem] text-muted">Đang tải…</p>
        ) : (
          <>
            {deleted.length > 0 && (
              <Section title="Đã xoá" right={`${deleted.length} nhóm`}>
                <Card>{deleted.map((c) => <ClubRow key={c.id} c={c} onChanged={reload} />)}</Card>
                <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Nhóm đã xoá bị ẩn với mọi thành viên cho tới khi bạn khôi phục.</p>
              </Section>
            )}
            <Section title="Đang dùng" right={`${live.length} nhóm`}>
              {live.length ? <Card>{live.map((c) => <ClubRow key={c.id} c={c} onChanged={reload} />)}</Card> : <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Chưa có nhóm nào.</p>}
            </Section>
          </>
        )}
      </main>
    </div>
  )
}
