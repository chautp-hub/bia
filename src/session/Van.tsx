import { useState } from 'react'
import { Link } from 'react-router'
import { useOwnsSession } from '../data/account'
import { updateGroup } from '../data/store'
import type { DraftResult, Group, Session } from '../data/types'
import { AlreadySaved, checkDraft, clearsTable, emptyDraft, exemptText, MAX_MOM_CARDS, finishGame, lossOf, MIN_PLAYERS, scoreGame, setCards, swap, tieGroups, toggleClear, toggleMom, toResults, undoGame, victimOf } from '../lib/bia'
import { Avatar, Balance, Card, Chip, Empty, Row, SaveBar, Section, Stepper, Title } from '../ui'

/** Lỗi ghi dữ liệu, nói dễ hiểu. */
function saveError(e: Error & { code?: string }) {
  if (e.code === 'permission-denied') return 'tài khoản trên máy này không có quyền ghi buổi này. Chỉ người tạo buổi (đã đăng nhập Google) mới ghi được ván.'
  if (e.code === 'unavailable' || /offline/i.test(e.message)) return 'máy đang mất mạng. Có mạng lại thì bấm Lưu lần nữa.'
  return e.message
}

export function Van({ s, g }: { s: Session; g: Group }) {
  const [rawDraft, setDraft] = useState<Record<string, DraftResult> | null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const own = useOwnsSession(s)
  const gi = g.games.length - 1
  const game = g.games[gi]
  // Ván mở lại để sửa thì tính theo luật lúc chơi ván đó.
  const rules = game.rules ?? s.rules
  const prev = g.games[gi - 1]
  const name = (id: string) => g.players.find((p) => p.id === id)?.name ?? '?'
  const player = (id: string) => g.players.find((p) => p.id === id) ?? { name: '?', color: '#888' }
  const run = (fn: (g: Group) => Group) => updateGroup(s, g.id, fn).catch((e: Error) => setErr(saveError(e)))

  if (s.ended)
    return (
      <Empty title="Buổi đã chơi xong">
        {gi} ván đã lưu. Xem kết quả và mở lại buổi để chơi tiếp ở tab Tổng hợp.
      </Empty>
    )
  if (game.order.length < MIN_PLAYERS)
    return (
      <Empty title={`Ván ${gi + 1} chưa đủ người`}>
        Cần ít nhất {MIN_PLAYERS} người. Thêm người hoặc cho người đang nghỉ vào lại ở <Link to={`/g/${s.club}/b/${s.id}/ban`}>tab Người & luật</Link>.
      </Empty>
    )

  if (rawDraft && own) {
    // Máy khác vừa thêm người vào ván khi đang nhập: người mới có ô trống, người đã nghỉ thì bỏ qua.
    const draft: Record<string, DraftResult> = { ...emptyDraft(game.order), ...Object.fromEntries(Object.entries(rawDraft).filter(([k]) => game.order.includes(k))) }
    const problem = checkDraft(game.order, draft, rules, name)
    const score = problem ? null : scoreGame(game.order, toResults(draft), rules)
    const set = (id: string, r: DraftResult) => setDraft({ ...draft, [id]: r })
    return (
      <>
        <Title no={gi + 1} title="Nhập kết quả" sub={`Chia ${rules.cards} lá · còn ${rules.cards} lá là móm`} />
        <Card className="overflow-hidden">
          {game.order.map((id, i) => {
            const r = draft[id]
            return (
              <div key={id} className="border-b border-hairline px-4 py-3 last:border-b-0">
                <div className="mb-2.5 flex items-center gap-2.5">
                  <span className="display w-4 text-center text-[1.1rem] font-bold text-muted">{i + 1}</span>
                  <Avatar p={player(id)} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{name(id)}</span>
                    {exemptText(rules, id) && <span className="text-[0.7059rem] text-amber-ink">{exemptText(rules, id)}</span>}
                  </span>
                  {r.n === 0 && <span className="rounded-sm bg-go-soft px-2 py-0.5 text-[0.7647rem] font-bold text-go">Thắng</span>}
                  {r.n === 0 && !rules.exempt?.[id]?.clear && (
                    <Chip active={!!r.d} onClick={() => set(id, toggleClear(r))}>
                      Dọn bàn
                    </Chip>
                  )}
                  <Chip active={r.m} onClick={() => set(id, toggleMom(r, rules))}>
                    Móm
                  </Chip>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Số lá còn
                    {r.m ? (
                      // Móm: bắt đầu từ số lá chia, chỉ bấm tăng thêm (không giảm dưới số lá chia).
                      <Stepper label={`số lá còn của ${name(id)}`} value={r.n} min={rules.cards} max={MAX_MOM_CARDS} onChange={(n) => set(id, setCards(r, n, rules))} />
                    ) : (
                      <Stepper typed label={`số lá còn của ${name(id)}`} value={r.n} max={rules.cards} onChange={(n) => set(id, setCards(r, n, rules))} />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Lỗ 10 chung
                    <Stepper label={`lỗ 10 chung của ${name(id)}`} value={r.c} onChange={(c) => set(id, { ...r, c: c ?? 0 })} />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 text-[0.7647rem] font-medium text-muted">
                    Lỗ 10 riêng
                    <Stepper label={`lỗ 10 riêng của ${name(id)}`} value={r.r} onChange={(x) => set(id, { ...r, r: x ?? 0 })} />
                  </div>
                </div>
              </div>
            )
          })}
        </Card>
        <Section title="Lá ván này" right="xem trước">
          {problem || !score ? (
            <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-amber-ink">{problem}</p>
          ) : (
            <Card className="overflow-hidden">
              {game.order.map((id) => {
                const all = toResults(draft)
                const r = all[id]
                const w = game.order.find((x) => all[x].n === 0) ?? ''
                const clear = clearsTable(all, w, rules)
                const k = rules.clearMul ?? 1
                const notes = [
                  r.n === 0 ? (clear ? `thắng, dọn bàn ×${k}` : 'thắng') : r.m ? `móm, mất ${lossOf(r, rules, clear, id, w)} lá` : clear && rules.exempt?.[id]?.clear ? `${r.n} lá, không nhân dọn bàn` : clear ? `${r.n} lá ×${k} = ${lossOf(r, rules, true, id, w)} lá` : `${r.n} lá`, r.c ? `ăn ${r.c} lỗ 10 chung` : '', r.r ? `đền ${name(victimOf(game.order, id))} ×${r.r}` : ''].filter(Boolean)
                return (
                  <Row key={id}>
                    <Avatar p={player(id)} size={28} />
                    <span className="flex flex-1 flex-col">
                      <span className="text-[0.8824rem] font-medium">{name(id)}</span>
                      <span className="text-[0.7059rem] text-muted">{notes.join(' · ')}</span>
                    </span>
                    <Balance v={score[id]} />
                  </Row>
                )
              })}
            </Card>
          )}
        </Section>
        {err && <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.8235rem] text-danger">Chưa lưu được ván: {err}</p>}
        <SaveBar>
          <button className="btn-secondary w-1/3!" onClick={() => setDraft(null)}>
            Hủy
          </button>
          <button
            className="btn-primary"
            disabled={!!problem || saving}
            onClick={async () => {
              // Ghi xong mới đóng form: ghi lỗi thì giữ nguyên số đã nhập và báo lỗi ngay trên nút.
              const res = toResults(draft)
              setSaving(true)
              setErr('')
              try {
                await updateGroup(s, g.id, (x) => finishGame(x, res, rules, gi))
                setDraft(null)
                scrollTo(0, 0)
              } catch (e) {
                // Ván này đã lưu từ lần bấm trước: đóng form, không lưu thêm ván lặp.
                if (e instanceof AlreadySaved) {
                  setDraft(null)
                  setErr(` Không lưu thêm lần nữa.`)
                } else setErr(saveError(e as Error))
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? 'Đang lưu…' : `Lưu & tạo ván ${gi + 2}`}
          </button>
        </SaveBar>
      </>
    )
  }

  const ties = tieGroups(game.order, prev?.res ?? null)
  const tied = new Set(ties.flat())
  const why = (id: string) => {
    if (!prev?.res) return 'Thứ tự tự quy ước'
    const r = prev.res[id]
    if (!r) return 'Mới vào, đánh cuối'
    return r.n === 0 ? 'Thắng ván trước' : r.m ? 'Móm ván trước' : `Còn ${r.n} lá ván trước`
  }
  return (
    <>
      <Title no={gi + 1} title="Thứ tự đánh" sub={gi ? `App tự xếp theo kết quả ván ${gi}` : own ? 'Ván đầu: cả nhóm tự quy ước, xếp bằng ↑↓' : 'Ván đầu: cả nhóm tự quy ước'} />
      {own && ties.map((t) => (
        <Empty key={t.join()} title={`${t.map(name).join(' và ')} bằng nhau`}>
          Tự thỏa thuận ai đánh trước rồi bấm ↑↓ để đổi tay.
        </Empty>
      ))}
      <Card className="overflow-hidden">
        {game.order.map((id, i) => (
          <Row key={id} className={tied.has(id) ? 'bg-amber-soft' : ''}>
            <span className={`display w-4 text-center text-[1.4rem] font-bold ${i === 0 ? 'text-suit' : 'text-muted'}`}>{i + 1}</span>
            <Avatar p={player(id)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{name(id)}</span>
              <span className="text-[0.7647rem] text-muted">{why(id)}</span>
            </span>
            {own && (
            <span className="flex gap-1">
              <button aria-label={`Đưa ${name(id)} lên`} disabled={i === 0} onClick={() => run((x) => swap(x, i, i - 1))} className="size-9 rounded-md border border-edge-strong bg-card text-[0.75rem] disabled:opacity-35">
                ▲
              </button>
              <button aria-label={`Đưa ${name(id)} xuống`} disabled={i === game.order.length - 1} onClick={() => run((x) => swap(x, i, i + 1))} className="size-9 rounded-md border border-edge-strong bg-card text-[0.75rem] disabled:opacity-35">
                ▼
              </button>
            </span>
            )}
          </Row>
        ))}
      </Card>
      {own && (
      <Link to={`/g/${s.club}/b/${s.id}/ban`} className="self-start px-0.5 text-[0.8235rem] font-semibold text-chalk">
        + Thêm người / cho nghỉ
      </Link>
      )}
      {err && <p className="m-0 text-[0.8235rem] text-danger">{err}</p>}
      {own && (
      <button className="btn-primary" onClick={() => setDraft(emptyDraft(game.order))}>
        Kết thúc ván {gi + 1} · nhập kết quả
      </button>
      )}
      {own && gi > 0 && (
        <button
          className="btn-secondary"
          onClick={async () => {
            const u = undoGame(g)
            if (!u) return
            await run(() => u.group)
            setDraft(Object.fromEntries(Object.entries(u.res).map(([k, r]) => [k, { ...r }])))
          }}
        >
          Hoàn tác ván {gi}
        </button>
      )}
    </>
  )
}
