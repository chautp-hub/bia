import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { monthStart, personOf } from '../club/parts'
import { useSessions } from '../data/store'
import { today, viDate } from '../lib/dates'
import { clubStats, formatMoney, memberDebt, memberDetail, type MemberSession } from '../lib/bia'
import { Avatar, Card, Empty, Loading, Row, Section, Segmented } from '../ui'
import { ClubLoader, FeltHeader, type ClubCtx } from './ClubParts'

type Range = 'month' | '3m' | 'year' | 'all'

const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'))
const tone = (v: number) => (v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-muted')
const dm = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7)
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–')

/** Ô chỉ số: số to, nhãn, dòng phụ nhỏ. */
function Tile({ value, label, sub, className = '' }: { value: string; label: string; sub?: string; className?: string }) {
  return (
    <span className="flex flex-col rounded-lg border border-edge bg-card px-2.5 py-2">
      <span className={`display text-[1.4118rem] leading-tight font-bold ${className}`}>{value}</span>
      <span className="text-[0.7059rem] text-muted">{label}</span>
      {sub && <span className="text-[0.6471rem] font-semibold text-felt-ink">{sub}</span>}
    </span>
  )
}

/** Đường lá cộng dồn qua từng buổi; nét đứt là mốc 0. */
function Curve({ points }: { points: number[] }) {
  const W = 320
  const H = 80
  const pts = [0, ...points]
  const lo = Math.min(0, ...pts)
  const hi = Math.max(0, ...pts)
  const span = hi - lo || 1
  const x = (i: number) => (i / (pts.length - 1)) * (W - 8) + 4
  const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 12)
  const last = pts[pts.length - 1]
  const color = last >= 0 ? 'var(--color-go)' : 'var(--color-amber-ink)'
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-20 w-full" role="img" aria-label="Lá cộng dồn qua từng buổi">
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--color-edge-strong)" strokeDasharray="3 3" strokeWidth="1" />
      <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      <circle cx={x(pts.length - 1)} cy={y(last)} r="4" fill={color} />
    </svg>
  )
}

const PAY: Record<MemberSession['pay'], string> = { live: 'đang chơi', paid: 'đã thanh toán', open: 'chưa thanh toán', none: '' }

function Body({ club }: ClubCtx) {
  const { mid = '' } = useParams()
  const { sessions, loading } = useSessions(club.id, true)
  const [range, setRange] = useState<Range>('3m')
  const [more, setMore] = useState(false)
  const name = personOf(club, sessions)
  const me = name(mid)
  const back = { to: `/g/${club.id}/thanh-vien`, label: 'Thành viên' }
  if (loading) return <Loading />

  const since = range === 'month' ? monthStart() : range === '3m' ? monthStart(2) : range === 'year' ? `${new Date().getFullYear()}-01-01` : ''
  const st = clubStats(sessions, since)
  const p = st.people[mid]
  const d = memberDetail(sessions, mid, since)
  const debt = memberDebt(sessions, mid, today())
  const first = memberDetail(sessions, mid).sessions.at(-1)?.s.date
  const monthRank = Object.entries(clubStats(sessions, monthStart()).people)
    .sort((a, b) => b[1].balance - a[1].balance)
    .findIndex(([id]) => id === mid)
  const live = sessions.filter((s) => !s.ended && s.groups.some((g) => g.players.some((x) => x.id === mid)))
  const liveRow = live.length ? memberDetail(live, mid).sessions[0] : undefined
  const maxRival = Math.max(1, ...d.rivals.map((r) => Math.abs(r.la)))
  const rows = more ? d.sessions : d.sessions.slice(0, 5)
  const known = club.members.some((m) => m.id === mid) || me.name !== '?'

  const sub = [first ? `Chơi từ ${viDate(first)}` : 'Chưa chơi buổi nào', monthRank >= 0 ? `hạng ${monthRank + 1} tháng ${Number(today().slice(5, 7))}` : ''].filter(Boolean).join(' · ')

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <FeltHeader back={back} title={known ? me.name : 'Không có người này'} sub={known ? sub : undefined} lead={known ? <Avatar p={me} size={48} /> : undefined}>
        {liveRow && (
          <Link
            to={`/g/${club.id}/b/${liveRow.s.id}`}
            className="mt-3 flex items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-[0.8235rem] text-white no-underline"
          >
            <span>● Đang chơi buổi {dm(liveRow.s.date)} · {liveRow.games} ván</span>
            <b className={liveRow.la >= 0 ? 'text-[#7fe0b0]' : 'text-[#f2b37a]'}>{signed(liveRow.la)} lá ›</b>
          </Link>
        )}
      </FeltHeader>
      <main className="flex flex-col gap-4 px-5 pt-4 pb-16">
        {!known ? (
          <Empty title="Không tìm thấy thành viên này">Có thể người này đã bị bỏ khỏi nhóm.</Empty>
        ) : (
          <>
            <Segmented
              value={range}
              onChange={(v) => {
                setRange(v)
                setMore(false)
              }}
              options={[
                { value: 'month', label: 'Tháng này' },
                { value: '3m', label: '3 tháng' },
                { value: 'year', label: 'Năm nay' },
                { value: 'all', label: 'Tất cả' },
              ]}
            />

            {!p || !d.sessions.length ? (
              <Empty title="Chưa chơi buổi nào trong khoảng này">Chọn khoảng thời gian dài hơn ở trên.</Empty>
            ) : (
              <>
                <Card className="p-4">
                  <div className="flex items-end justify-between">
                    <span className="flex flex-col">
                      <span className="text-[0.7647rem] text-muted">Tổng thắng thua (lá chơi)</span>
                      <span className={`display text-[2.6rem] leading-none font-bold ${tone(p.balance)}`}>{signed(p.balance)} lá</span>
                    </span>
                    <span className="flex flex-col text-right">
                      <span className="text-[0.7647rem] text-muted">TB mỗi ván</span>
                      <span className="display text-[1.2rem] font-bold">{signed(Math.round((p.balance / Math.max(1, p.games)) * 10) / 10).replace('.', ',')} lá</span>
                    </span>
                  </div>
                  {d.curve.length > 1 && (
                    <>
                      <Curve points={d.curve} />
                      <span className="text-[0.7059rem] text-muted">Lá cộng dồn qua {d.curve.length} buổi · nét đứt là mốc 0</span>
                    </>
                  )}
                </Card>

                <div className="grid grid-cols-3 gap-2">
                  <Tile value={String(p.games)} label="ván chơi" />
                  <Tile value={String(p.wins)} label="ván thắng" sub={`${pct(p.wins, p.games)} · công bằng ${pct(d.fair, p.games)}`} />
                  <Tile value={String(p.moms)} label="lần móm" sub={pct(p.moms, p.games)} />
                  <Tile value={String(p.tens)} label="lỗ 10 ăn" />
                  <Tile value={String(p.clears)} label="lần dọn bàn" />
                  <Tile value={String(d.sessions.length)} label="buổi chơi" sub={`thắng ${d.sessionWins} buổi`} />
                </div>
                <p className="-mt-2 mb-0 px-0.5 text-[0.7059rem] text-muted">
                  Công bằng: tỉ lệ thắng nếu cả bàn thắng đều nhau, tính theo các ván người này chơi (bàn 3 người 33%, bàn 4 người 25%).
                </p>
              </>
            )}

            <Section title="Công nợ" right="tính đến hôm nay">
              <Card className="overflow-hidden">
                {debt.oweSessions > 0 ? (
                  <Row className="bg-amber-soft">
                    <span className="flex flex-1 flex-col">
                      <span className="font-medium">Còn phải trả</span>
                      <span className="text-[0.7647rem] text-muted">
                        {debt.oweSessions} buổi chưa thanh toán{debt.days > 0 ? ` · chậm ${debt.days} ngày` : ''}
                      </span>
                    </span>
                    <span className="text-right font-bold text-amber-ink">
                      {[debt.owe ? `−${debt.owe} lá` : '', debt.oweMoney ? `−${formatMoney(debt.oweMoney)}` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </Row>
                ) : (
                  <Row>
                    <span className="flex-1 font-medium">Không còn nợ buổi nào</span>
                    <span className="font-bold text-go">✓</span>
                  </Row>
                )}
                {debt.getSessions > 0 && (
                  <Row>
                    <span className="flex flex-1 flex-col">
                      <span className="font-medium">Còn được nhận</span>
                      <span className="text-[0.7647rem] text-muted">{debt.getSessions} buổi chưa thanh toán</span>
                    </span>
                    <span className="text-right font-bold text-go">
                      {[debt.get ? `+${debt.get} lá` : '', debt.getMoney ? `+${formatMoney(debt.getMoney)}` : ''].filter(Boolean).join(' · ')}
                    </span>
                  </Row>
                )}
                {p && p.serviceMoney > 0 && (
                  <Row>
                    <span className="flex flex-1 flex-col">
                      <span className="font-medium">Tiền bàn đã góp</span>
                      <span className="text-[0.7647rem] text-muted">trong khoảng đã chọn{p.serviceLa ? ` · ${p.serviceLa} lá` : ''}</span>
                    </span>
                    <span className="font-bold">{formatMoney(p.serviceMoney)}</span>
                  </Row>
                )}
              </Card>
            </Section>

            {d.rivals.length > 0 && (
              <Section title="Đối đầu" right="lá ăn / mất với từng người">
                <Card className="overflow-hidden">
                  {d.rivals.map((r) => (
                    <Row key={r.id}>
                      <Avatar p={name(r.id)} size={28} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{name(r.id).name}</span>
                        <span className="text-[0.7059rem] text-muted">
                          chung {r.games} ván · thắng {r.won}, thua {name(r.id).name} {r.lost}
                        </span>
                        <span className="mt-1 h-1.5 overflow-hidden rounded-full bg-hairline">
                          <span className={`block h-full rounded-full ${r.la >= 0 ? 'bg-go' : 'bg-amber'}`} style={{ width: `${(Math.abs(r.la) / maxRival) * 100}%` }} />
                        </span>
                      </span>
                      <span className={`shrink-0 font-bold ${tone(r.la)}`}>{signed(r.la)} lá</span>
                    </Row>
                  ))}
                </Card>
                <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Mỗi ván, người thua trả lá cho người thắng ván đó. Cộng các dòng lại bằng tổng lá chơi ở trên.</p>
              </Section>
            )}

            {(d.bestSession || d.worstSession || d.bestGame || d.streak > 1) && (
              <Section title="Kỷ lục">
                <div className="grid grid-cols-2 gap-2">
                  {d.bestSession && <Tile value={`${signed(d.bestSession.la)} lá`} label={`buổi thắng đậm nhất · ${dm(d.bestSession.date)}`} className="text-go" />}
                  {d.worstSession && <Tile value={`${signed(d.worstSession.la)} lá`} label={`buổi thua đậm nhất · ${dm(d.worstSession.date)}`} className="text-amber-ink" />}
                  {d.streak > 0 && <Tile value={`${d.streak} ván`} label="chuỗi thắng dài nhất" />}
                  {d.bestGame && <Tile value={`${signed(d.bestGame.la)} lá`} label={`ván ăn nhiều nhất · ${dm(d.bestGame.date)}`} />}
                </div>
              </Section>
            )}

            {d.sessions.length > 0 && (
              <Section title="Các buổi đã chơi" right={`${d.sessions.length} buổi`}>
                <Card className="overflow-hidden">
                  {rows.map((x) => (
                    <Link key={x.s.id} to={`/g/${club.id}/b/${x.s.id}`} className="flex min-h-[3.1765rem] items-center gap-3 border-b border-hairline px-4 py-2 text-ink no-underline last:border-b-0">
                      <span className="flex flex-1 flex-col">
                        <span className="font-medium">
                          {dm(x.s.date)}
                          {x.pay === 'live' ? ' · đang chơi' : ''}
                        </span>
                        <span className={`text-[0.7647rem] ${x.pay === 'open' ? 'text-amber-ink' : 'text-muted'}`}>
                          {[`${x.games} ván`, `thắng ${x.wins}`, x.pay !== 'live' ? PAY[x.pay] : ''].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className={`font-bold ${tone(x.la)}`}>{signed(x.la)} lá</span>
                      <span className="text-muted">›</span>
                    </Link>
                  ))}
                  {d.sessions.length > 5 && (
                    <button className="w-full py-2.5 text-[0.8235rem] font-semibold text-felt-ink" onClick={() => setMore(!more)}>
                      {more ? 'Thu gọn' : `Xem thêm ${d.sessions.length - 5} buổi ›`}
                    </button>
                  )}
                </Card>
              </Section>
            )}
          </>
        )}
      </main>
    </div>
  )
}

/** Trang chi tiết một thành viên: số liệu, công nợ, đối đầu, kỷ lục, các buổi đã chơi. Cập nhật ngay khi có ván mới. */
export function MemberScreen() {
  return <ClubLoader>{(ctx) => <Body {...ctx} />}</ClubLoader>
}
