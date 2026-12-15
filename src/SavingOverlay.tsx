import { useEffect, useState } from 'react'
import { useSaving } from './data/store'

/**
 * Lúc đang ghi dữ liệu: phủ kín màn hình, chặn mọi lần bấm, tới khi ghi xong (hoặc báo lỗi).
 * Lớp chặn bật ngay; hộp "Đang xử lý…" hiện sau một chút để lần ghi nhanh không bị nháy.
 */
export function SavingOverlay() {
  const saving = useSaving()
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (!saving) return setStep(0)
    const a = setTimeout(() => setStep(1), 250)
    const b = setTimeout(() => setStep(2), 6000)
    const c = setTimeout(() => setStep(3), 25000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
      clearTimeout(c)
    }
  }, [saving])
  useEffect(() => {
    if (!saving) return
    // Đang lưu mà đóng/tải lại trang thì trình duyệt hỏi lại.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [saving])
  // Mạng treo quá lâu thì cho đóng lớp chặn để app không bị khoá cứng (lần ghi vẫn chạy tiếp ở nền).
  if (!saving || step === 4) return null
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-label="Đang xử lý"
      className={`fixed inset-0 z-[100] flex items-center justify-center px-8 motion-safe:transition-colors ${step ? 'bg-black/35' : 'bg-transparent'}`}
    >
      {step > 0 && (
        <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-2xl bg-card p-5 text-center shadow-lg">
          <span className="size-8 rounded-full motion-safe:animate-spin border-4 border-felt-soft border-t-felt" aria-hidden />
          <span className="display text-[1.1765rem] font-semibold">Đang xử lý…</span>
          <span className="text-[0.8235rem] text-muted">
            {step === 3 ? 'Lâu quá chưa xử lý xong. Đóng thì nhớ xem danh sách ván ở tab Chơi Live đã có ván đó chưa rồi hãy nhập lại.' : step > 1 ? 'Mạng đang chậm, app vẫn đang xử lý. Chờ thêm chút, đừng tắt app và đừng nhập lại.' : 'Chờ xử lý xong rồi làm tiếp nhé.'}
          </span>
          {step === 3 && (
            <button className="btn-secondary" onClick={() => setStep(4)}>
              Đóng, xem lại sau
            </button>
          )}
        </div>
      )}
    </div>
  )
}
