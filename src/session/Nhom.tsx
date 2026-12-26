import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useOwnsSession } from '../data/account'
import { backend, updateGroup, updateSession, useCanPlay } from '../data/store'
import type { Club, Group, Player, Session } from '../data/types'
import { addPlayer, changeRules, currentGame, exemptText, flipExempt, hasPlayed, MAX_PLAYERS, MIN_PLAYERS, pruneChap, pruneChapMore, removePlayer, rulesLocked, totals, winBonus, withChap, withChapMore } from '../lib/bia'
import { Avatar, Card, Row, Section } from '../ui'
import { ChapCard, ChapMoreCards } from './Chap'
import { ExemptButton, ExemptPanel } from './Exempt'
import { RulesForm } from './RulesForm'

/** Tab "Người & luật": ai đang chơi, ai nghỉ, thêm người giữa buổi (từ thành viên nhóm), luật, kết thúc buổi. */
export function Nhom({ s, g, club }: { s: Session; g: Group; club: Club }) {
  const [err, setErr] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [opened, setOpened] = useState<string | null>(null)
  // Chỉ người tạo buổi (đăng nhập Google) mới sửa, xoá được; người khác chỉ xem.
  const own = useOwnsSession(s)
  const edit = own && !s.ended
  // Thêm, cho nghỉ người chơi: cả người đang chơi trong buổi. Luật, ngoại lệ, chấp: chỉ người tạo buổi.
  const play = useCanPlay(s) && !s.ended
  const nav = useNavigate()
  const rLocked = rulesLocked(s.groups)
  const catchErr = (p: Promise<unknown>) => p.catch((e: Error) => setErr(e.message))
  const run = (fn: (x: Group) => Group) => catchErr(updateGroup(s, g.id, fn))
  const gi = g.games.length - 1
  const order = currentGame(g).order
  const { games } = totals(g, s.rules)
  const playing = order.map((id) => g.players.find((p) => p.id === id)).filter((p): p is Player => !!p)
  const resting = g.players.filter((p) => !order.includes(p.id))
  const outside = club.members.filter((m) => !g.players.some((p) => p.id === m.id))
  const full = order.length >= MAX_PLAYERS
  const record = (id: string) => (games[id] ? `đã chơi ${games[id]} ván` : 'chưa chơi ván nào')

  return (
    <>
      <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">Người & luật</h1>
      {rLocked && edit && (
        <p className="m-0 rounded-xl bg-amber-soft p-3 text-[0.7647rem] text-amber-ink">
          Sửa luật hoặc ngoại lệ lúc này chỉ áp cho ván {gi + 1} trở đi. {gi} ván đã lưu giữ nguyên kết quả theo luật lúc chơi.
        </p>
      )}

      <Section title={`Đang chơi ván ${gi + 1}`} right={`${order.length}/${MAX_PLAYERS}`}>
        <Card className="overflow-hidden">
          {playing.map((p) => {
            const ex = s.rules.exempt?.[p.id]
            const open = opened === p.id && edit
            const sub = [gi > 0 ? record(p.id) : '', exemptText(s.rules, p.id)].filter(Boolean).join(' · ')
            return (
              <div key={p.id} className="border-b border-hairline last:border-b-0">
                <Row className="border-b-0">
                  <Avatar p={p} size={28} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{p.name}</span>
                    {sub && <span className="text-[0.7647rem] text-muted">{sub}</span>}
                  </span>
                  {edit && <ExemptButton name={p.name} ex={ex} open={open} onClick={() => setOpened(open ? null : p.id)} />}
                  {play && (
                    <button onClick={() => run((x) => removePlayer(x, p.id))} className="h-11 min-w-11 px-2 text-[0.8235rem] font-semibold text-danger">
                      {hasPlayed(g, p.id) ? 'Nghỉ' : 'Bỏ'}
                    </button>
                  )}
                </Row>
                {open && (
                  <ExemptPanel
                    name={p.name}
                    ex={ex}
                    rules={s.rules}
                    note={gi > 0 ? 'Chỉ áp từ ván đang chơi.' : undefined}
                    onFlip={(k) => catchErr(updateSession(s, (x) => changeRules(x, flipExempt(x.rules, p.id, k))))}
                  />
                )}
              </div>
            )
          })}
          {playing.length === 0 && <Row className="text-[0.8235rem] text-muted">Chưa có ai chơi.</Row>}
        </Card>
        {play && order.length < MIN_PLAYERS && <p className="m-0 text-[0.7647rem] text-amber-ink">Cần ít nhất {MIN_PLAYERS} người mới chơi được ván {gi + 1}.</p>}
        {gi > 0 && play && <p className="m-0 text-[0.7647rem] text-muted">Thêm, cho nghỉ lúc nào cũng được; các ván đã lưu giữ nguyên. Người mới vào đánh cuối, đổi tay ở tab Chơi Live.</p>}
      </Section>

      {resting.length > 0 && (
        <Section title="Đang nghỉ" right="kết quả cũ vẫn tính">
          <Card className="overflow-hidden">
            {resting.map((p) => (
              <Row key={p.id}>
                <Avatar p={p} size={28} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium text-muted">{p.name}</span>
                  <span className="text-[0.7647rem] text-muted">{record(p.id)}</span>
                </span>
                {play && (
                  <button disabled={full} onClick={() => run((x) => addPlayer(x, p))} className="px-1 text-[0.8235rem] font-semibold text-chalk disabled:opacity-40">
                    Vào lại
                  </button>
                )}
              </Row>
            ))}
          </Card>
        </Section>
      )}

      {play && (
        <Section title="Thêm người vào chơi" right={full ? `ván đã đủ ${MAX_PLAYERS} người` : undefined}>
          {outside.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" aria-label="Thêm thành viên vào buổi">
              {outside.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={full}
                  onClick={() => run((x) => addPlayer(x, m))}
                  className="h-11 shrink-0 rounded-md border border-edge-strong bg-card px-3 text-[0.8235rem] font-semibold text-ink disabled:opacity-40"
                >
                  + {m.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="m-0 text-[0.7647rem] text-muted">
              Mọi thành viên đã vào buổi. Thêm thành viên mới ở tab <Link to={`/g/${club.id}/thanh-vien`}>Thành viên</Link> của nhóm.
            </p>
          )}
        </Section>
      )}

      <Section title="Luật chơi" right={s.ended ? 'buổi đã xong' : !own ? 'chỉ xem' : rLocked ? `sửa thì áp từ ván ${gi + 1}` : undefined}>
        <Card className="p-4">
          <RulesForm
            value={s.rules}
            disabled={!edit}
            onChange={(rules) => catchErr(updateSession(s, (x) => changeRules(x, withChapMore(withChap({ ...rules, ...(x.rules.exempt ? { exempt: x.rules.exempt } : {}) }, x.rules.chap), x.rules.chapMore))))}
            rate={s.rate}
            onRate={own ? (rate) => catchErr(updateSession(s, (x) => ({ ...x, rate }))) : undefined}
          />
        </Card>
        <Card className="flex flex-col gap-1 p-4 text-[0.8235rem] text-muted">
          <span>Hết ván: còn bao nhiêu lá thì âm bấy nhiêu, người thắng cộng tổng số đó.</span>
          <span>Lỗ 10 chung: mỗi lỗ ăn 1 lá của từng người còn lại.</span>
          <span>Lỗ 10 riêng (đền): mỗi lỗ ăn số lá bằng số người của ván, của người đánh ngay trước.</span>
        </Card>
      </Section>

      {/* Luật chấp giữa những người trong buổi; sửa giữa buổi thì như luật khác: áp từ ván đang chơi. */}
      <ChapCard
        players={g.players}
        value={pruneChap(s.rules.chap ?? [], g.players.map((p) => p.id))}
        readOnly={!edit}
        right={s.ended ? 'buổi đã xong' : !own ? 'chỉ xem' : rLocked ? `sửa thì áp từ ván ${gi + 1}` : undefined}
        onChange={(chap) => catchErr(updateSession(s, (x) => changeRules(x, withChap(x.rules, chap))))}
      />
      <ChapMoreCards
        players={g.players}
        value={pruneChapMore(s.rules.chapMore ?? [], g.players.map((p) => p.id))}
        readOnly={!edit}
        right={s.ended ? 'buổi đã xong' : !own ? 'chỉ xem' : rLocked ? `sửa thì áp từ ván ${gi + 1}` : undefined}
        bonus={winBonus(s.rules)}
        onChange={(list) => catchErr(updateSession(s, (x) => changeRules(x, withChapMore(x.rules, list))))}
      />

      {own && (
      <Section title="Buổi chơi">
        <p className="m-0 px-0.5 text-[0.7647rem] text-muted">{s.ended ? 'Buổi đã kết thúc. Mở lại ở tab Kết quả.' : 'Kết thúc buổi ở tab Kết quả.'}</p>
        {deleting ? (
          <div ref={(el) => el?.scrollIntoView({ block: 'center' })}>
            <Card className="flex flex-col gap-3 p-4">
              <span className="text-[0.8824rem] font-semibold">Xoá buổi "{s.title}"?</span>
              <span className="text-[0.8235rem] text-muted">Mọi ván, tiền bàn và thanh toán của buổi này mất hẳn, không lấy lại được. Mọi máy trong nhóm đều không còn thấy buổi này.</span>
              <div className="flex gap-2">
                <button className="btn-secondary flex-1" onClick={() => setDeleting(false)}>
                  Không xoá
                </button>
                <button
                  className="btn-primary flex-1 bg-danger!"
                  onClick={() => {
                    setDeleting(false)
                    backend
                      .deleteSession(s.club, s.id)
                      .then(() => nav(`/g/${s.club}`, { replace: true }))
                      .catch((e: Error) => setErr(e.message))
                  }}
                >
                  Xoá hẳn
                </button>
              </div>
            </Card>
          </div>
        ) : (s.paid ?? []).length > 0 ? (
          <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Đã có người được đánh dấu thanh toán nên không xoá buổi được.</p>
        ) : (
          <button className="btn-secondary text-danger!" onClick={() => setDeleting(true)}>
            Xoá buổi chơi
          </button>
        )}
      </Section>
      )}
      {err && <p className="m-0 text-[0.8235rem] text-danger">Không lưu được: {err}</p>}
    </>
  )
}
