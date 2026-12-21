import { Link } from 'react-router'
import type { Club, Player, Session } from '../data/types'
import { clubStats, formatMoney, openBalances, payStatus, playBalance, type OpenBalance } from '../lib/bia'
import { titleHasDate, today, viDate } from '../lib/dates'
import { Avatar, Balance, Card, Empty, Row, Section } from '../ui'
import { AddSessionButton, Balls, monthStart, PayBadge, personOf, played, Stat, useCreator } from './parts'

type Who = (id: string) => Pick<Player, 'name' | 'color'>

const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'))

/**
 * Dòng "Tạo bởi …": tên người tạo, không hiện gmail cho cả nhóm thấy. Tên chỉ là gmail (Google không có tên)
 * thì ghi "chủ nhóm" nếu đúng là chủ nhóm, không thì bỏ dòng này. Buổi cũ không rõ người tạo thì không hiện.
 */
function Creator({ s, club, dark }: { s: Session; club: Club; dark?: boolean }) {
  const c = useCreator(s, club)
  const name = c?.name.includes('@') ? '' : (c?.name ?? '')
  const owner = s.createdBy === club.createdBy
  const who = name && owner ? `${name} (chủ nhóm)` : name || (owner ? 'chủ nhóm' : '')
  if (!c || !who) return null
  return (
    <span className={`flex min-w-0 items-center gap-1.5 text-[0.7647rem] ${dark ? 'text-white/75' : 'text-muted'}`}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
        <circle cx="12" cy="8" r="3.6" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </svg>
      <span className="truncate">
        Tạo bởi <b className={dark ? 'font-semibold text-white' : 'font-semibold text-ink'}>{who}</b>
      </span>
    </span>
  )
}

/** Buổi đang chơi: thẻ nỉ xanh nổi bật, ván thứ mấy, lá từng người, người tạo, nút vào bàn. */
function Playing({ club, s }: { club: Club; s: Session }) {
  const g = s.groups[0]
  const bal = playBalance(s)
  const order = [...g.players].sort((a, b) => (bal[b.id] ?? 0) - (bal[a.id] ?? 0))
  const n = played(s)
  const sub = [titleHasDate(s.title, s.date) ? '' : viDate(s.date), s.place].filter(Boolean).join(' · ')
  return (
    <Link to={`/g/${club.id}/b/${s.id}`} className="flex flex-col gap-2 rounded-lg border border-edge bg-card px-3.5 py-3 text-ink no-underline">
      <span className="flex items-center gap-2">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-suit/10 px-2 py-0.5 text-[0.6471rem] font-bold tracking-wide text-suit">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full rounded-full bg-suit opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-1.5 rounded-full bg-suit" />
          </span>
          ĐANG CHƠI
        </span>
        <span className="min-w-0 flex-1 text-[1.0588rem] leading-snug font-bold">{s.title}</span>
        <span className="shrink-0 text-[0.7647rem] text-muted">
          <b className="text-ink">ván {n + 1}</b>
        </span>
      </span>

      <span className="flex flex-wrap gap-1">
        {order.map((p) => {
          const v = bal[p.id] ?? 0
          return (
            <span key={p.id} className="flex items-center gap-1 rounded-full bg-paper py-0.5 pr-2 pl-0.5 text-[0.7647rem]">
              <Avatar p={p} size={18} />
              <span className="font-medium">{p.name}</span>
              {n > 0 && <b className={v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-muted'}>{signed(v)}</b>}
            </span>
          )
        })}
      </span>

      <span className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col">
          {sub && <span className="truncate text-[0.7647rem] text-muted">{sub}</span>}
          <Creator s={s} club={club} />
        </span>
        <span className="felt flex h-9 shrink-0 items-center rounded-lg px-4 text-[0.8824rem] font-bold text-white">Vào bàn ›</span>
      </span>
    </Link>
  )
}

/** Buổi đã chơi xong gần nhất: ô ngày, tên, số ván, người nhất, người tạo, tình trạng thanh toán. */
function LastSession({ club, s, name }: { club: Club; s: Session; name: Who }) {
  const [, m, d] = s.date.split('-')
  const top = Object.entries(playBalance(s)).sort((a, b) => b[1] - a[1])[0]
  const people = s.groups.flatMap((g) => g.players)
  return (
    <Link to={`/g/${club.id}/b/${s.id}`} className="no-underline text-ink">
      <Card className="flex flex-col gap-2.5 p-4">
        <span className="flex items-start gap-3">
          <span className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-felt-soft py-1.5 text-felt-ink">
            <span className="display text-[1.4118rem] leading-none font-bold">{d}</span>
            <span className="text-[0.6471rem] font-semibold opacity-80">TH {Number(m)}</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[1.0588rem] leading-snug font-bold">{s.title}</span>
            <span className="flex min-w-0 items-center gap-1.5">
              <Balls people={people} max={6} />
              <span className="truncate text-[0.7647rem] text-muted">
                {[`${played(s)} ván`, `${people.length} người`, s.place].filter(Boolean).join(' · ')}
              </span>
            </span>
          </span>
          <span className="self-center text-muted">›</span>
        </span>
        {top && top[1] > 0 && (
          <span className="flex items-center gap-2 rounded-lg bg-go-soft/70 px-3 py-2 text-[0.8235rem]">
            <span aria-hidden="true">🏆</span>
            <Avatar p={name(top[0])} size={22} />
            <span className="flex-1">
              <b>{name(top[0]).name}</b> nhất buổi
            </span>
            <b className="text-go">+{top[1]} lá</b>
          </span>
        )}
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Creator s={s} club={club} />
          <PayBadge s={s} />
        </span>
      </Card>
    </Link>
  )
}

/** Thẻ Công nợ chưa thanh toán: số dư cộng dồn các buổi đã xong chưa thanh toán. Âm (đỏ) là còn nợ, dương (xanh) là chưa được trả, bằng 0 không hiện. */
function Balances({ club, list, name }: { club: Club; list: OpenBalance[]; name: Who }) {
  const money = (v: number) => (v < 0 ? ` · nợ ${formatMoney(-v)} tiền bàn` : v > 0 ? ` · được trả ${formatMoney(v)} tiền bàn` : '')
  return (
    <Section title="Công nợ chưa thanh toán" right={list.length ? <Link className="hit" to={`/g/${club.id}/thanh-toan`}>Thanh toán ›</Link> : undefined}>
      {!list.length ? (
        <Card className="px-4 py-3 text-[0.8824rem] font-medium text-go">✓ Mọi người đã thanh toán xong</Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-end gap-2 border-b border-hairline px-3 py-2 text-[0.6471rem] leading-tight font-semibold text-muted">
            <span className="flex-1 whitespace-nowrap">Tên</span>
            <span className="w-[3.6rem] shrink-0 text-right whitespace-nowrap">Số dư</span>
            <span className="w-[4.2rem] shrink-0 text-right whitespace-nowrap">Số ngày</span>
          </div>
          {list.map((d) => (
            <div key={d.id} className="flex items-center gap-2 border-b border-hairline px-3 py-2 last:border-b-0">
              <Avatar p={name(d.id)} size={28} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.9412rem] leading-snug font-medium">{name(d.id).name}</span>
                <span className="text-[0.7059rem] text-muted">
                  từ {viDate(d.since).slice(0, 5)} · {d.sessions} buổi{money(d.money)}
                </span>
              </span>
              <span className={`w-[3.6rem] shrink-0 text-right text-[0.9412rem] font-bold tabular-nums ${d.la < 0 ? 'text-suit' : d.la > 0 ? 'text-go' : 'text-muted'}`}>
                {d.la > 0 ? `+${d.la}` : d.la < 0 ? `−${-d.la}` : '0'}
              </span>
              <span className={`w-[4.2rem] shrink-0 text-right text-[0.8824rem] tabular-nums ${d.days >= 7 ? 'font-bold text-amber-ink' : ''}`}>
                {d.days ? `${d.days} ngày` : 'hôm nay'}
              </span>
            </div>
          ))}
        </Card>
      )}
    </Section>
  )
}

export function TongQuan({ club, sessions }: { club: Club; sessions: Session[] }) {
  const name = personOf(club, sessions)
  const playing = sessions.filter((s) => !s.ended)
  const done = sessions.filter((s) => s.ended).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
  const unpaid = done.filter((s) => !payStatus(s).done)
  const month = clubStats(sessions, monthStart())
  // Xếp hạng đủ cả nhóm: mọi thành viên (chưa chơi tháng này thì xếp cuối) và cả người chơi ngoài danh sách.
  const ids = [...new Set([...club.members.map((m) => m.id), ...Object.keys(month.people)])]
  const board = ids
    .map((id) => ({ id, p: month.people[id] }))
    .sort((a, b) => Number(!!b.p) - Number(!!a.p) || (b.p?.balance ?? 0) - (a.p?.balance ?? 0))
  const last = done[0]
  const debts = openBalances(sessions, today())
  // Tổng lá còn nợ theo số dư cộng dồn (giống bảng Công nợ): cộng phần âm của từng người, buổi thắng đã bù trừ buổi thua.
  const owed = debts.reduce((n, d) => n + Math.max(0, -d.la), 0)

  if (!sessions.length)
    return (
      <>
        <Empty title="Nhóm chưa có buổi chơi nào">Thêm buổi chơi đầu tiên, chọn người chơi rồi ghi từng ván.</Empty>
        <AddSessionButton code={club.id} />
      </>
    )

  return (
    <>
      {playing.map((s) => (
        <Playing key={s.id} club={club} s={s} />
      ))}
      {!playing.length && <AddSessionButton code={club.id} />}

      <div className="grid grid-cols-2 gap-2">
        <Link to={`/g/${club.id}/thanh-toan`} className="flex no-underline text-ink">
          <span className="flex flex-1 flex-col rounded-xl bg-felt-soft px-3 py-2.5">
            <span className="text-[0.7059rem] text-muted">Chưa thanh toán</span>
            <span className={`text-[1.0588rem] leading-snug font-bold ${unpaid.length ? 'text-amber-ink' : 'text-go'}`}>{unpaid.length ? `${unpaid.length} buổi` : '✓ Xong hết'}</span>
            <span className="text-[0.7059rem] text-muted">{unpaid.length ? (owed ? `còn ${owed} lá chưa trả ›` : 'không ai còn nợ lá ›') : 'không ai nợ lá'}</span>
          </span>
        </Link>
        <Stat label="Tháng này" value={`${month.sessions} buổi`} sub={`${month.games} ván`} />
      </div>

      {done.length > 0 && <Balances club={club} list={debts} name={name} />}

      {board.length > 0 && (
        <Section title={`Xếp hạng tháng ${Number(today().slice(5, 7))}`} right={<Link className="hit" to={`/g/${club.id}/thong-ke`}>Xem thống kê ›</Link>}>
          <Card className="overflow-hidden">
            {board.map(({ id, p }, i) => (
              <Row key={id} className={p ? '' : 'opacity-60'}>
                <b className="w-5 text-center">{p ? i + 1 : '–'}</b>
                <Avatar p={name(id)} size={28} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="leading-snug font-medium">{name(id).name}</span>
                  <span className="text-[0.7059rem] text-muted">{p ? `${p.games} ván · thắng ${p.wins}` : 'chưa chơi tháng này'}</span>
                </span>
                {p ? <Balance v={p.balance} /> : <span className="text-[0.8235rem] text-muted">—</span>}
              </Row>
            ))}
          </Card>
        </Section>
      )}

      {last && (
        <Section title="Buổi gần nhất">
          <LastSession club={club} s={last} name={name} />
        </Section>
      )}
    </>
  )
}
