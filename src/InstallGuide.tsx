import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { canPromptInstall, currentEnv, dismissedRecently, inAppName, isIOS, promptInstall, rememberDismiss, subscribeInstall, type InstallEnv } from './lib/install'

/** Biểu tượng app (lá bài và bi số 1), giống biểu tượng trên màn hình chính. */
function Logo({ size }: { size: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="" aria-hidden="true" className="shrink-0 rounded-[22%]" />
}

function useInstall() {
  const env = useSyncExternalStore(subscribeInstall, currentEnv, () => 'standalone' as InstallEnv)
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false)
  return { env, canPrompt }
}

/** Đang chạy như app đã cài lên màn hình chính. */
export const useStandalone = () => useInstall().env === 'standalone'

/** Có nên mời cài app không: chưa cài, và (máy tính thì chỉ khi trình duyệt cho cài một lần). */
function useShouldOfferInstall() {
  const { env, canPrompt } = useInstall()
  return env !== 'standalone' && (env !== 'desktop' || canPrompt)
}

const CloseIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

/**
 * Nút nhỏ mời cài app, nổi ở cuối màn hình. Ẩn khi đang chạy như app, hoặc người dùng
 * vừa tắt trong 7 ngày (vẫn còn hàng "Cài app" ở cuối trang để mở lại).
 */
export function InstallPill({ bottom = 'max(env(safe-area-inset-bottom),0.9412rem)' }: { bottom?: string }) {
  const offer = useShouldOfferInstall()
  const [hidden, setHidden] = useState(dismissedRecently)
  const [open, setOpen] = useState(false)
  if (!offer || hidden) return open ? <InstallSheet onClose={() => setOpen(false)} /> : null

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 z-20 mx-auto flex max-w-md px-4" style={{ bottom }}>
        <div className="pointer-events-auto flex w-full items-center gap-1 rounded-lg bg-felt py-1.5 pr-1.5 pl-2 text-white shadow-[0_6px_20px_rgba(0,0,0,.28)]">
          <InstallButton className="flex flex-1 items-center gap-2.5 py-1 pr-2 text-left text-[0.9412rem] font-semibold" onGuide={() => setOpen(true)}>
            <Logo size={30} />
            Cài app lên màn hình chính
          </InstallButton>
          <button
            type="button"
            aria-label="Để sau"
            onClick={() => {
              rememberDismiss()
              setHidden(true)
            }}
            className="flex size-9 items-center justify-center text-white/60"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
      {open && <InstallSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Hàng "Cài app" đặt trong trang: luôn có khi chưa cài, kể cả khi đã tắt nút nổi. */
export function InstallRow() {
  const offer = useShouldOfferInstall()
  const [open, setOpen] = useState(false)
  if (!offer) return null
  return (
    <>
      <InstallButton className="flex min-h-[3.5294rem] w-full items-center gap-3 rounded-xl border border-edge bg-card px-4 py-2 text-left text-ink" onGuide={() => setOpen(true)}>
        <Logo size={34} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.9412rem] font-semibold">Cài app lên màn hình chính</span>
          <span className="text-[0.7941rem] text-muted">Mở nhanh như app thật, toàn màn hình</span>
        </span>
        <span className="text-muted">›</span>
      </InstallButton>
      {open && <InstallSheet onClose={() => setOpen(false)} />}
    </>
  )
}

/** Bấm: trình duyệt cho cài một lần thì mở hộp thoại cài, không thì mở hướng dẫn. */
function InstallButton({ className, onGuide, children }: { className: string; onGuide: () => void; children: ReactNode }) {
  const { canPrompt } = useInstall()
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (canPrompt) void promptInstall().catch(onGuide)
        else onGuide()
      }}
    >
      {children}
    </button>
  )
}

const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Chia sẻ" className="mx-0.5 inline-block -translate-y-0.5 text-chalk">
    <path d="M12 15V3M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
  </svg>
)

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 text-[0.9412rem] leading-snug">
          <span aria-hidden="true" className="display flex size-7 shrink-0 items-center justify-center rounded-full bg-felt text-[0.8824rem] font-semibold text-white">
            {i + 1}
          </span>
          <span className="pt-0.5">{it}</span>
        </li>
      ))}
    </ol>
  )
}

/** Tấm hướng dẫn trượt lên từ dưới, nội dung theo loại máy và trình duyệt. */
export function InstallSheet({ onClose }: { onClose: () => void }) {
  const { env } = useInstall()
  const app = inAppName(navigator.userAgent)
  const [copied, setCopied] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    sheet.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const ios = isIOS(navigator.userAgent, navigator.maxTouchPoints)
  let title = 'Cài Sổ tay Bi-a lên màn hình chính'
  let intro: ReactNode = 'Mở nhanh như app thật, toàn màn hình, không phải tìm lại link mỗi lần đi đánh.'
  let steps: ReactNode[] = []

  if (env === 'in-app') {
    title = `Mở bằng ${ios ? 'Safari' : 'Chrome'} để cài app`
    intro = `${app ?? 'Ứng dụng này'} mở trang bằng trình duyệt riêng: không cài app được, và có nút bấm bị chặn.`
    steps = [
      <>
        Bấm nút <b>•••</b> ở góc {app === 'Zalo' ? 'trên bên phải' : ios ? 'dưới hoặc trên bên phải' : 'trên bên phải'}.
      </>,
      <>
        Chọn <b>{app === 'Zalo' ? 'Mở bằng trình duyệt' : ios ? 'Mở trong Safari' : 'Mở trong Chrome'}</b> (hoặc "Mở bằng trình duyệt bên ngoài").
      </>,
      <>Trong {ios ? 'Safari' : 'Chrome'}, bấm lại nút "Cài app lên màn hình chính".</>,
    ]
  } else if (env === 'ios') {
    steps = [
      <>
        Bấm nút <ShareIcon />
        <b>Chia sẻ</b>, ở thanh dưới cùng của Safari hoặc cạnh thanh địa chỉ của Chrome.
      </>,
      <>
        Kéo xuống, chọn <b>Thêm vào MH chính</b> (Add to Home Screen).
      </>,
      <>
        Bấm <b>Thêm</b>. Từ giờ mở app bằng biểu tượng lá bài và bi số 1.
      </>,
      <>
        App trên màn hình chính chưa biết các nhóm đã vào ở đây: mở app, chép lại <b>link mời</b> chủ nhóm gửi rồi dán vào ô ở trang đầu.
      </>,
    ]
  } else {
    steps = [
      <>
        Bấm nút <b>⋮</b> ở góc trên bên phải trình duyệt.
      </>,
      <>
        Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.
      </>,
      <>
        Bấm <b>Cài đặt</b>. Biểu tượng lá bài và bi số 1 sẽ có trên màn hình chính.
      </>,
    ]
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 overflow-hidden rounded-t-xl bg-card px-5 pt-0 pb-[max(env(safe-area-inset-bottom),1.1765rem)] text-ink outline-none"
      >
        <div className="rail -mx-5" />
        <div className="flex items-start gap-3 pt-1">
          <Logo size={44} />
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 id="install-title" className="display m-0 text-[1.4118rem] leading-tight font-bold">
              {title}
            </h2>
          </div>
          <button type="button" aria-label="Đóng" onClick={onClose} className="-mt-1 -mr-2 flex size-10 shrink-0 items-center justify-center text-muted">
            <CloseIcon size={20} />
          </button>
        </div>
        <p className="m-0 text-[0.8824rem] text-muted">{intro}</p>
        <Steps items={steps} />
        <div className="flex gap-2 pt-1">
          {env === 'in-app' && (
            <button
              type="button"
              className="btn-secondary flex-1"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(location.href)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }}
            >
              {copied ? 'Đã sao chép link' : 'Sao chép link'}
            </button>
          )}
          <button type="button" className="btn-primary flex-1" onClick={onClose}>
            Đã hiểu
          </button>
        </div>
        {env === 'in-app' && copied && <p className="m-0 -mt-2 text-[0.8235rem] text-muted">Mở {ios ? 'Safari' : 'Chrome'}, dán link vào thanh địa chỉ.</p>}
      </div>
    </div>
  )
}
