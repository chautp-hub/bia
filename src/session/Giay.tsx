import { useState } from 'react'
import { ownsEntry, useAccount, useOwnsClub } from '../data/account'
import { newId, updateSession, useCanPlay, useEditor } from '../data/store'
import type { Club, Group, PaperTable, Player, Session } from '../data/types'
import { formatLa, paperCount, paperOf, paperTables } from '../lib/bia'
import { dropPaperLogged, putPaperLogged } from '../lib/logs'
import { Avatar, Card, Row, SaveBar, Section } from '../ui'

/** Tối đa bao nhiêu bảng giấy trong một buổi (khớp luật bảo mật). */
const MAX_TABLES = 30

type Cell = { neg: boolean; n: string }
type Draft = { t: PaperTable; no: number; step: 1 | 2; isNew: boolean }

const toCells = (values: Record<string, number>): Record<string, Cell> =>
  Object.fromEntries(Object.entries(values).map(([id, v]) => [id, { neg: v < 0, n: v ? String(Math.abs(v)) : '' }]))

const valueOf = (c: Cell | undefined) => (c && c.n ? (c.neg ? -1 : 1) * Number(c.n) : 0)

const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')
const tone = (v: number) => (v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-muted')
const clock = (at: number) => (at ? new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '')

/**
 * Tab Ghi giấy: các bảng chơi giấy của buổi. Mỗi bảng là vài người chơi riêng, ghi số lá cuối bảng;
 * số của mọi bảng cộng dồn vào tab Kết quả (cùng thanh toán, thống kê).
 */
export function Giay({ s, g, club }: { s: Session; g: Group; club: Club }) {
  // Buổi đã chơi xong thì chỉ xem; muốn nhập, sửa phải mở lại buổi. Chủ nhóm sửa lúc nào cũng được.
  const boss = useOwnsClub(club)
  const own = (useCanPlay(s) && !s.ended) || boss
  const acc = useAccount()
  const [draft, setDraft] = useState<Draft | null>(null)
  const tables = paperTables(s)
  const who = (id: string): Player => g.players.find((p) => p.id === id) ?? club.members.find((m) => m.id === id) ?? { id, name: '?', color: '#888' }

  if (draft && own) return <Editor s={s} g={g} club={club} draft={draft} setDraft={setDraft} who={who} />

  const total = paperOf(s)
  const count = paperCount(s)
  const people = Object.keys(count).sort((a, b) => (total[b] ?? 0) - (total[a] ?? 0))
  const add = () => {
    const by = acc?.uid
    setDraft({ t: { id: newId(), players: [], values: {}, at: Date.now(), ...(by ? { by } : {}) }, no: tables.length + 1, step: 1, isNew: true })
  }

  return (
    <>
      <Section title="Các bảng ghi giấy" right={tables.length ? `${tables.length} bảng` : undefined}>
        <p className="m-0 px-0.5 text-[0.8235rem] text-muted">
          Mỗi bảng là một nhóm người chơi riêng, tạo bao nhiêu bảng cũng được. Số lá của mọi bảng được cộng vào tab Kết quả.
        </p>
        {tables.map((t, i) => (
          <Card key={t.id} className="overflow-hidden">
            <div className="flex min-h-11 items-center gap-2 border-b border-hairline px-4 py-1.5">
              <span className="flex-1 text-[0.9412rem] font-semibold">Bảng {i + 1}</span>
              <span className="text-[0.7647rem] text-muted">{[`${t.players.length} người`, clock(t.at)].filter(Boolean).join(' · ')}</span>
              {/* Người tạo buổi và chủ nhóm sửa, xoá được mọi bảng; người chơi khác chỉ bảng do chính mình tạo. */}
              {own && !boss && !ownsEntry(acc, s, t.by) && <span className="text-[0.7059rem] text-muted">người khác ghi</span>}
              {own && (boss || ownsEntry(acc, s, t.by)) && (
                <button
                  type="button"
                  aria-label={`Sửa bảng ${i + 1}`}
                  onClick={() => setDraft({ t, no: i + 1, step: 2, isNew: false })}
                  className="-mr-2 h-11 px-2 text-[0.8235rem] font-semibold text-felt"
                >
                  Sửa ›
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 px-3 py-2.5">
              {t.players.map((id) => (
                <span key={id} className="flex items-center gap-1 rounded-full bg-paper py-0.5 pr-2.5 pl-0.5 text-[0.8235rem]">
                  <Avatar p={who(id)} size={20} />
                  {who(id).name} <b className={tone(t.values[id] ?? 0)}>{signed(t.values[id] ?? 0)}</b>
                </span>
              ))}
            </div>
          </Card>
        ))}
        {own && tables.length < MAX_TABLES && (
          <button
            type="button"
            onClick={add}
            className="min-h-12 rounded-lg border-[1.5px] border-dashed border-felt/45 bg-felt-soft/40 px-4 text-[0.9412rem] font-semibold text-felt"
          >
            ＋ Tạo bảng ghi giấy mới
          </button>
        )}
        {!tables.length && !own && <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Buổi này chưa có bảng ghi giấy nào.</p>}
      </Section>

      {people.length > 0 && (
        <Section title="Cộng dồn ghi giấy" right="đã vào tab Kết quả">
          <Card className="overflow-hidden">
            {people.map((id) => (
              <Row key={id}>
                <Avatar p={who(id)} size={28} />
                <span className="min-w-0 flex-1 truncate text-[0.9412rem] font-medium">
                  {who(id).name} <span className="text-[0.7647rem] font-normal text-muted">· {count[id]} bảng</span>
                </span>
                <b className={`tabular-nums ${tone(total[id] ?? 0)}`}>{signed(total[id] ?? 0)}</b>
              </Row>
            ))}
          </Card>
        </Section>
      )}
    </>
  )
}

/** Tạo, sửa một bảng: bước 1 chọn người chơi, bước 2 nhập số lá cuối bảng. */
function Editor({ s, g, club, draft, setDraft, who }: { s: Session; g: Group; club: Club; draft: Draft; setDraft: (d: Draft | null) => void; who: (id: string) => Player }) {
  const { t, no, step, isNew } = draft
  const [picked, setPicked] = useState<string[]>(t.players)
  const [cells, setCells] = useState(() => toCells(t.values))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [deleting, setDeleting] = useState(false)
  const ed = useEditor(club) ?? { uid: '', who: 'Không rõ tên' }

  const outside = club.members.filter((m) => !g.players.some((p) => p.id === m.id))
  const values = Object.fromEntries(picked.map((id) => [id, valueOf(cells[id])]))
  const sum = Object.values(values).reduce((a, b) => a + b, 0)
  const any = Object.values(values).some(Boolean)
  const set = (id: string, c: Partial<Cell>) => setCells((x) => ({ ...x, [id]: { ...(x[id] ?? { neg: false, n: '' }), ...c } }))
  const toggle = (id: string) => setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))
  const go = (step: 1 | 2) => setDraft({ ...draft, t: { ...t, players: picked, values }, step })

  const run = async (fn: (x: Session) => Session) => {
    setBusy(true)
    setErr('')
    try {
      await updateSession(s, fn)
      setDraft(null)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  const pickRow = (p: Player) => (
    <Row key={p.id}>
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-[var(--color-felt)]" aria-label={`Chọn ${p.name}`} checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
        <Avatar p={p} size={28} />
        <span className="min-w-0 flex-1 truncate text-[0.9412rem] font-medium">{p.name}</span>
      </label>
    </Row>
  )
  const steps = (
    <div className="flex gap-1.5" aria-hidden="true">
      <span className="h-1 flex-1 rounded-full bg-felt" />
      <span className={`h-1 flex-1 rounded-full ${step === 2 ? 'bg-felt' : 'bg-edge'}`} />
    </div>
  )
  const groupLabel = (text: string) => <div className="border-b border-hairline bg-paper/60 px-4 py-1.5 text-[0.7059rem] font-semibold text-muted">{text}</div>

  if (step === 1)
    return (
      <>
        <Section title={`Bảng ${no} · Bước 1/2`} right="chọn người chơi">
          {steps}
          <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Chọn ít nhất 2 người chơi bảng này. Thành viên chưa vào buổi sẽ được thêm vào buổi khi lưu bảng.</p>
          <Card className="overflow-hidden">
            {groupLabel('Đang trong buổi')}
            {g.players.map(pickRow)}
            {outside.length > 0 && groupLabel('Thành viên nhóm chưa vào buổi')}
            {outside.map(pickRow)}
          </Card>
        </Section>
        <SaveBar>
          <button className="btn-secondary w-1/3!" onClick={() => setDraft(null)}>
            Huỷ
          </button>
          <button className="btn-primary" disabled={picked.length < 2} onClick={() => go(2)}>
            {picked.length < 2 ? 'Chọn ít nhất 2 người' : `Tiếp: nhập số (${picked.length} người) ›`}
          </button>
        </SaveBar>
      </>
    )

  return (
    <>
      <Section title={`Bảng ${no} · Bước 2/2`} right="lá cuối bảng">
        {steps}
        <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Ghi số lá cuối cùng của từng người. Thắng để dấu +, thua bấm nút dấu để đổi thành −. Ai không nhập là 0.</p>
        <fieldset disabled={busy} className="min-w-0">
          <Card className="overflow-hidden">
            {picked.map((id) => {
              const p = who(id)
              const c = cells[id] ?? { neg: false, n: '' }
              const v = valueOf(c)
              return (
                <Row key={id}>
                  <Avatar p={p} size={28} />
                  <span className="min-w-0 flex-1 truncate text-[0.9412rem] font-medium">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => set(id, { neg: !c.neg })}
                    aria-label={`${p.name}: đang ${c.neg ? 'thua' : 'thắng'}, bấm để đổi`}
                    className={`h-11 w-11 shrink-0 rounded-lg border text-[1.2rem] font-bold ${c.neg ? 'border-amber-ink/40 bg-amber-soft text-amber-ink' : 'border-go/40 bg-go-soft text-go'}`}
                  >
                    {c.neg ? '−' : '+'}
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label={`Số lá của ${p.name}`}
                    title="Số lá"
                    value={c.n}
                    placeholder="0"
                    onChange={(e) => set(id, { n: e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 4) })}
                    className={`h-11 w-[4.2rem] shrink-0 rounded-lg border border-field bg-card px-2.5 text-right text-[1rem] font-semibold tabular-nums outline-none placeholder:text-muted focus:border-felt focus:ring-2 focus:ring-felt-soft ${v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-ink'}`}
                  />
                </Row>
              )
            })}
          </Card>
        </fieldset>
        {sum !== 0 ? (
          <p role="status" className="m-0 rounded-lg bg-amber-soft px-3.5 py-2.5 text-[0.8235rem] text-amber-ink">
            Tổng thắng và thua phải bằng 0, đang lệch <b>{formatLa(sum)}</b>. Sửa lại cho khớp rồi mới lưu được.
          </p>
        ) : (
          any && <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Tổng thắng và thua đã khớp (bằng 0).</p>
        )}
        <div className="flex flex-wrap items-center gap-x-4">
          <button type="button" disabled={busy} className="h-11 text-[0.8235rem] font-semibold text-felt" onClick={() => go(1)}>
            ‹ Đổi người chơi
          </button>
          {any && (
            <button type="button" disabled={busy} className="h-11 text-[0.8235rem] font-semibold text-muted" onClick={() => setCells({})}>
              Về 0
            </button>
          )}
          {!isNew && !deleting && (
            <button type="button" disabled={busy} className="ml-auto h-11 text-[0.8235rem] font-semibold text-danger" onClick={() => setDeleting(true)}>
              Xoá bảng này
            </button>
          )}
        </div>
        {deleting && (
          // Xác nhận ngay trong app: hộp confirm() của trình duyệt bị chặn trong Zalo, Messenger.
          <Card className="flex flex-col gap-3 p-4">
            <span className="text-[0.8824rem] font-semibold">Xoá bảng {no}?</span>
            <span className="text-[0.8235rem] text-muted">Số lá của bảng này bị bỏ khỏi tab Kết quả. Không lấy lại được. Việc xoá được ghi vào tab Logs.</span>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" disabled={busy} onClick={() => setDeleting(false)}>
                Giữ lại
              </button>
              <button className="btn-primary flex-1 bg-danger!" disabled={busy} onClick={() => void run((x) => dropPaperLogged(x, t.id, club.members, ed, Date.now()))}>
                Xoá bảng
              </button>
            </div>
          </Card>
        )}
        {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
      </Section>
      <SaveBar>
        <button className="btn-secondary w-1/3!" disabled={busy} onClick={() => (isNew ? go(1) : setDraft(null))}>
          {isNew ? '‹ Bước 1' : 'Huỷ'}
        </button>
        <button className="btn-primary" disabled={sum !== 0 || busy} onClick={() => void run((x) => putPaperLogged(x, { ...t, players: picked, values }, club.members, ed, Date.now()))}>
          Lưu bảng {no}
        </button>
      </SaveBar>
    </>
  )
}
