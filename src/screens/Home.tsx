import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountPill } from '../AccountCard'
import { useAccount } from '../data/account'
import { recentClubs, useUid } from '../data/store'
import { useScreen } from '../navHistory'
import { ClubCard, useClubSummaries } from './ClubCard'
import { InstallRow, useStandalone } from '../InstallGuide'
import { firebaseEnabled } from '../lib/firebase'
import { today } from '../lib/dates'
import { linkPath } from '../lib/invite'
import { tetGreeting } from '../lib/tet'
import { useTet } from '../theme'
import { Avatar, Empty, inputCls, PlayingCard, Section } from '../ui'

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

/**
 * App đã cài lên màn hình chính: ô dán link mời. Trên iPhone, app đã cài không dùng chung dữ liệu với Safari
 * và bấm link trong tin nhắn chỉ mở Safari, nên đây là cách duy nhất để app vào nhóm.
 */
function PasteInvite() {
  const nav = useNavigate()
  const [text, setText] = useState('')
  const [err, setErr] = useState(false)
  return (
    <Section title="Vào nhóm bằng link mời">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const path = linkPath(text)
          if (path) void nav(path)
          else setErr(true)
        }}
      >
        <input className={inputCls} inputMode="url" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} placeholder="Dán link mời vào đây" aria-label="Link mời" value={text} onChange={(e) => {
            setText(e.target.value)
            setErr(false)
          }} />
        <button className="btn-primary h-auto! w-24! shrink-0" disabled={!text.trim()}>
          Vào
        </button>
      </form>
      {err && <p className="m-0 px-0.5 text-[0.8235rem] text-danger">Đây không phải link mời. Chép nguyên link chủ nhóm gửi rồi dán lại nhé.</p>}
    </Section>
  )
}

/** Màn đầu: các nhóm đã vào trên máy này, nút tạo nhóm mới. Vào nhóm người khác bằng link mời chủ nhóm gửi. */
export function Home() {
  const recent = recentClubs()
  const acc = useAccount()
  const uid = useUid()
  const sums = useClubSummaries(recent)
  const standalone = useStandalone()
  const tet = useTet()
  // Ghi Trang chủ vào lịch sử để màn sau quay lại đúng tên "Các nhóm".
  useScreen('Các nhóm')

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="felt flex flex-col gap-2 px-5 pt-[max(env(safe-area-inset-top),0.75rem)] pb-5 text-white">
        <div className="flex justify-start pt-2">
          <AccountPill />
        </div>
        <div className="flex items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="display m-0 text-[2.2rem] leading-none font-bold">Sổ tay Bi-a</h1>
            <p className={`m-0 mt-1.5 text-[0.8824rem] ${tet ? 'font-medium text-[#ffe3a1]' : 'text-[#cfe3d7]'}`}>{tet ? tetGreeting(today()) : 'Tự xếp thứ tự đánh, tự cộng lá cho cả nhóm.'}</p>
          </div>
          <HeaderArt />
        </div>
      </header>
      <div className="rail" />
      <main className="flex flex-col gap-5 px-5 pt-5 pb-10">
        {standalone && <PasteInvite />}

        <Section title="Nhóm của bạn" right={recent.length ? `${recent.length} nhóm` : undefined}>
          {sums.length > 0 ? (
            sums.map((s, i) => <ClubCard key={s.recent.id} sum={s} uid={uid} featured={i === 0} />)
          ) : (
            <p className="m-0 px-0.5 text-[0.8235rem] text-muted">{standalone ? 'App này chưa vào nhóm nào. Chép link mời chủ nhóm gửi rồi dán vào ô ở trên.' : 'Máy này chưa vào nhóm nào. Muốn vào nhóm của bạn bè thì nhờ chủ nhóm gửi link mời rồi mở link đó.'}</p>
          )}
          {acc?.google ? (
            <Link to="/tao-nhom" className="flex h-12 items-center justify-center rounded-lg border-[1.5px] border-dashed border-edge-strong font-semibold text-felt-ink no-underline">
              + Tạo nhóm mới
            </Link>
          ) : (
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Muốn tạo nhóm riêng thì bấm Đăng nhập ở góc trái phía trên. Vào nhóm của người khác chỉ cần link mời.</p>
          )}
        </Section>

        <InstallRow />
        {!firebaseEnabled && <Empty title="Đang chạy trên máy này">Chưa cấu hình Firebase nên dữ liệu chỉ lưu trên máy này, chưa gửi link mời cho máy khác được.</Empty>}
      </main>
      <footer className="mt-auto border-t border-hairline px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-center text-[0.7647rem] text-muted">
        Bản quyền: <a href="mailto:chautp@gmail.com" className="text-muted">chautp@gmail.com</a>
      </footer>
    </div>
  )
}
