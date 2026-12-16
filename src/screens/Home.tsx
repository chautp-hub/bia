import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountPill } from '../AccountCard'
import { useAccount } from '../data/account'
import { recentClubs, useUid } from '../data/store'
import { useScreen } from '../navHistory'
import { ClubCard, useClubSummaries } from './ClubCard'
import { InstallRow } from '../InstallGuide'
import { invitePath } from '../lib/invite'
import { firebaseEnabled } from '../lib/firebase'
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

/** Màn đầu: các nhóm đã vào trên máy này, vào nhóm bằng mã mời, nút tạo nhóm mới. */
export function Home() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const path = invitePath(code)
  const recent = recentClubs()
  const acc = useAccount()
  const uid = useUid()
  const sums = useClubSummaries(recent)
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
            <p className="m-0 mt-1.5 text-[0.8824rem] text-[#cfe3d7]">Tự xếp thứ tự đánh, tự cộng lá cho cả nhóm.</p>
          </div>
          <HeaderArt />
        </div>
      </header>
      <div className="rail" />
      <main className="flex flex-col gap-5 px-5 pt-5 pb-10">
        <Section title="Vào nhóm bằng mã mời">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (path) void nav(path)
            }}
          >
            <input className={inputCls} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={16} placeholder="Mã mời" aria-label="Mã mời" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button className="btn-primary h-auto! w-28! shrink-0" disabled={!path}>
              Vào
            </button>
          </form>
        </Section>

        <Section title="Nhóm của bạn" right={recent.length ? `${recent.length} nhóm` : undefined}>
          {sums.length > 0 ? (
            sums.map((s, i) => <ClubCard key={s.recent.id} sum={s} uid={uid} featured={i === 0} />)
          ) : (
            <p className="m-0 px-0.5 text-[0.8235rem] text-muted">Máy này chưa vào nhóm nào. Nhập mã mời bạn bè gửi ở trên.</p>
          )}
          {acc?.google ? (
            <Link to="/tao-nhom" className="flex h-12 items-center justify-center rounded-lg border-[1.5px] border-dashed border-edge-strong font-semibold text-felt-ink no-underline">
              + Tạo nhóm mới
            </Link>
          ) : (
            <p className="m-0 px-0.5 text-[0.7647rem] text-muted">Muốn tạo nhóm riêng thì bấm Đăng nhập ở góc trái phía trên. Vào nhóm của người khác chỉ cần mã mời.</p>
          )}
        </Section>

        <InstallRow />
        {!firebaseEnabled && <Empty title="Đang chạy trên máy này">Chưa cấu hình Firebase nên dữ liệu chỉ lưu trên máy này, chưa chia sẻ mã mời cho máy khác được.</Empty>}
      </main>
      <footer className="mt-auto border-t border-hairline px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-center text-[0.7647rem] text-muted">
        Bản quyền: <a href="mailto:chautp@gmail.com" className="text-muted">chautp@gmail.com</a>
      </footer>
    </div>
  )
}
