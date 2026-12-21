import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../data/account'
import { canPlay, updateSession, useMyMember, useSessions } from '../data/store'
import type { Club, Session } from '../data/types'
import { accountantMoves, combinePay, formatMoney, payStatus, setPaid } from '../lib/bia'
import { titleHasDate, viDate } from '../lib/dates'
import { Owes, PaidButton, payVerb, PersonSelect } from '../session/BangLa'
import { Avatar, Card, Empty, Loading, Row, Section } from '../ui'
import { clubBack, ClubLoader, FeltHeader } from './ClubParts'

/**
 * Thanh toán gộp: chọn các buổi đã kết thúc, cộng lá và tiền bàn của từng người thành một bảng.
 * Đánh dấu một người đã trả / đã nhận thì đánh dấu người đó ở từng buổi đã chọn.
 * Chỉ liệt kê buổi còn người chưa thanh toán; buổi vừa xong ngay trên trang này vẫn giữ lại tới khi rời trang.
 */
function Body({ club }: { club: Club }) {
  const { sessions, loading, error } = useSessions(club.id, true)
  // Buổi đã từng hiện trên trang (lúc còn người chưa thanh toán): đánh dấu xong cũng không biến mất giữa chừng.
  const shown = useRef(new Set<string>())
  for (const s of sessions) if (s.ended && !payStatus(s).done && payStatus(s).due.length > 0) shown.current.add(s.id)
  const ended = sessions.filter((s) => s.ended && payStatus(s).due.length > 0 && shown.current.has(s.id))
  // Mặc định chọn các buổi còn người chưa thanh toán; giữ nguyên lựa chọn khi đánh dấu xong.
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [accountant, setAccountant] = useState<string | null>(null)
  const me = useAccount()
  const member = useMyMember(club.id)
  if (loading) return <Loading />
  const chosen = picked ?? new Set(ended.filter((s) => !payStatus(s).done).map((s) => s.id))
  const selected = ended.filter((s) => chosen.has(s.id))
  const toggle = (id: string) => {
    const next = new Set(chosen)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  const now = combinePay(selected)
  // Số đầy đủ (kể cả phần đã trả) để người đã xong vẫn thấy mình đã trả bao nhiêu.
  const full = combinePay(selected.map((s) => ({ ...s, paid: [] })))
  const players = sessions.flatMap((s) => s.groups.flatMap((g) => g.players))
  const who = (id: string) => club.members.find((m) => m.id === id) ?? players.find((p) => p.id === id) ?? { name: '?', color: '#888' }
  const people = [...now.people].sort((a, b) => Number(now.isDone(a)) - Number(now.isDone(b)) || now.la[a] - now.la[b] || now.money[a] - now.money[b])
  const openLa = Object.fromEntries(now.open.map((id) => [id, now.la[id]]))
  const openMoney = Object.fromEntries(now.open.map((id) => [id, now.money[id]]))
  const noPayer = selected.filter((s) => (s.fee?.amount ?? 0) > 0 && !s.fee?.payer)
  // Kế toán: mặc định là kế toán chung của các buổi đã chọn (nếu các buổi cùng một người).
  const accs = [...new Set(selected.map((s) => s.accountant).filter(Boolean))]
  const acc = accountant ?? (accs.length === 1 && now.people.includes(accs[0]!) ? accs[0]! : null)
  const moves = acc ? accountantMoves(openLa, openMoney, acc) : []
  const part = (la: number, money: number) => [la ? `${la} lá` : '', money ? formatMoney(money) : ''].filter(Boolean).join(' · ')

  // Chỉ đánh dấu được nếu máy này có quyền ở mọi buổi của người đó (trong các buổi đã chọn): tạo buổi, hoặc đang chơi trong buổi.
  const mine = new Set(selected.filter((s) => canPlay(me, s, member)).map((s) => s.id))
  const canMark = (id: string) => now.sessionsOf[id].every((sid) => mine.has(sid))
  const others = selected.filter((s) => !mine.has(s.id))

  async function mark(id: string) {
    const on = !now.isDone(id)
    setBusy(id)
    setErr('')
    try {
      const ids = new Set(now.sessionsOf[id])
      await Promise.all(selected.filter((s) => ids.has(s.id)).map((s: Session) => updateSession(s, (x) => setPaid(x, id, on))))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={{ to: clubBack(club.id), label: club.name }} title="Thanh toán nhiều buổi" sub="Chọn các buổi, gộp lại trả một lần" />
      <main className="flex flex-col gap-5 px-5 pt-4 pb-10">
        {error && <Empty title="Không tải được các buổi">{error}</Empty>}
        {!ended.length ? (
          <Empty title="Không còn buổi nào cần thanh toán">Buổi đã thanh toán xong không hiện ở đây. Kết thúc một buổi chơi mà còn người chưa thanh toán thì buổi đó hiện ở đây.</Empty>
        ) : (
          <>
            <Section title="Chọn buổi" right={`${selected.length}/${ended.length} buổi`}>
              <Card className="overflow-hidden">
                {ended.map((s) => {
                  const p = payStatus(s)
                  const on = chosen.has(s.id)
                  return (
                    <label key={s.id} className="flex min-h-[3.5294rem] cursor-pointer items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0">
                      <input type="checkbox" className="size-5 shrink-0 accent-[var(--color-felt)]" checked={on} onChange={() => toggle(s.id)} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[0.9412rem] font-semibold">{s.title}</span>
                        <span className="text-[0.7941rem] text-muted">
                          {[titleHasDate(s.title, s.date) ? '' : viDate(s.date), s.fee?.amount ? `tiền bàn ${formatMoney(s.fee.amount)}` : ''].filter(Boolean).join(' · ') || ' '}
                        </span>
                      </span>
                      <span className={`shrink-0 text-[0.7647rem] font-semibold ${p.done ? 'text-go' : 'text-amber-ink'}`}>{p.done ? '✓ đã xong' : `còn ${p.open.length} người`}</span>
                    </label>
                  )
                })}
              </Card>
            </Section>

            {selected.length > 0 && (
              <>
                <Section title="Bảng tổng hợp" right={now.open.length ? `còn ${now.open.length}/${people.length} người` : 'đã xong hết'}>
                  <Card className={`px-4 py-3 text-[0.8235rem] font-semibold ${now.open.length ? 'bg-amber-soft text-amber-ink' : 'bg-go-soft text-go'}`}>
                    {now.open.length ? `Gộp ${selected.length} buổi · bấm Đã trả / Đã nhận khi từng người xong` : `✓ ${selected.length} buổi đã chọn đã thanh toán xong`}
                  </Card>
                  <Card className="overflow-hidden">
                    {people.map((id) => {
                      const done = now.isDone(id)
                      const la = done ? full.la[id] : now.la[id]
                      const money = done ? full.money[id] : now.money[id]
                      const n = now.sessionsOf[id].length
                      return (
                        <Row key={id}>
                          <Avatar p={who(id)} size={28} />
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="text-[0.8824rem] font-medium">{who(id).name}</span>
                            <Owes la={la} money={money} extra={`${n} buổi`} />
                          </span>
                          <PaidButton ok={done} verb={payVerb(la, money)} disabled={!canMark(id)} onClick={() => busy || void mark(id)} />
                        </Row>
                      )
                    })}
                  </Card>
                  {noPayer.length > 0 && (
                    <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">
                      {noPayer.map((s) => s.title).join(', ')} chưa chọn người trả tiền bàn cho quán, nên {formatMoney(noPayer.reduce((n, s) => n + (s.fee?.amount ?? 0), 0))} tiền góp chưa biết đưa cho ai. Chọn ở tab Kết quả của buổi đó.
                    </p>
                  )}
                  {me?.google && others.length > 0 && (
                    <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">
                      Chỉ người tạo buổi và người đang chơi trong buổi mới đánh dấu thanh toán được. Máy này không chơi {others.map((s) => s.title).join(", ")}, nên người có lá ở các buổi đó chỉ xem được.
                    </p>
                  )}
                  <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Đánh dấu một người thì người đó được đánh dấu đã thanh toán ở từng buổi đã chọn. Bấm lại để bỏ.</p>
                  {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
                </Section>

                {now.open.length > 0 && (
                  <Section title="Kế toán" right="thu của người âm, trả người dương">
                    <Card className="p-4">
                      <PersonSelect
                        label="Kế toán"
                        none="Chọn người làm kế toán"
                        value={acc}
                        people={people.map((id) => ({ id, ...who(id) }))}
                        onChange={setAccountant}
                      />
                    </Card>
                    {acc && moves.length > 0 && (
                      <Card className="overflow-hidden">
                        {moves.map((m) => {
                          const give = part(Math.max(0, -m.la), Math.max(0, -m.money))
                          const get = part(Math.max(0, m.la), Math.max(0, m.money))
                          return (
                            <Row key={m.id}>
                              <Avatar p={who(m.id)} size={28} />
                              <span className="flex flex-1 flex-col text-[0.8824rem]">
                                {give && (
                                  <span>
                                    <b>{who(m.id).name}</b> → {who(acc).name}: <b>{give}</b>
                                  </span>
                                )}
                                {get && (
                                  <span>
                                    {who(acc).name} → <b>{who(m.id).name}</b>: <b>{get}</b>
                                  </span>
                                )}
                              </span>
                            </Row>
                          )
                        })}
                      </Card>
                    )}
                    <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Chỉ tính người chưa thanh toán. Lá bàn đã nằm trong số lá; tiền bàn góp tiền mặt ghi riêng bằng đồng.</p>
                  </Section>
                )}
              </>
            )}
          </>
        )}
        <Link to={clubBack(club.id)} className="btn-secondary no-underline">
          Về trang nhóm
        </Link>
      </main>
    </div>
  )
}

export function SettleMany() {
  return <ClubLoader>{(ctx) => <Body {...ctx} />}</ClubLoader>
}
