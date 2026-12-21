import type { ReactNode } from 'react'
import type { Player } from './data/types'
import { formatLa } from './lib/bia'

/** Các khối giao diện cùng cỡ, bo góc với src/ui.tsx của Cung đường; biểu tượng đổi sang bi-a và bài lá. */

/** Mỗi người là một viên bi màu: chấm trắng ở giữa ghi chữ cái cuối của tên, có vệt sáng như bi thật. */
export function Avatar({ p, size = 32 }: { p: Pick<Player, 'name' | 'color'>; size?: number }) {
  const initial = p.name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? '?'
  return (
    <span
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,.55) 0 ${size * 0.1}px, transparent ${size * 0.22}px), radial-gradient(circle at 50% 50%, ${p.color} 55%, color-mix(in srgb, ${p.color} 70%, #000) 100%)`,
      }}
    >
      <span className="display flex items-center justify-center rounded-full bg-white font-bold text-[#17201b]" style={{ width: size * 0.54, height: size * 0.54, fontSize: size * 0.32 }}>
        {initial}
      </span>
    </span>
  )
}

const SUITS = [
  { s: '♠', red: false },
  { s: '♥', red: true },
  { s: '♦', red: true },
  { s: '♣', red: false },
]

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-edge bg-card ${className}`}>{children}</div>
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between px-0.5">
        <span className="display text-[1.1765rem] font-semibold">{title}</span>
        {right && <span className="text-[0.8235rem] text-muted">{right}</span>}
      </div>
      {children}
    </section>
  )
}

/** `group`: khung chứa nút (Segmented, Stepper) thì không dùng <label>, tránh bấm chữ nhãn lại bấm trúng nút đầu. */
export function Field({ label, hint, group, children }: { label: string; hint?: ReactNode; group?: boolean; children: ReactNode }) {
  const inner = (
    <>
      <span className="text-[0.8235rem] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[0.7647rem] text-muted">{hint}</span>}
    </>
  )
  return group ? (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-1.5">
      {inner}
    </div>
  ) : (
    <label className="flex min-w-0 flex-col gap-1.5">{inner}</label>
  )
}

export function Segmented<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" className="grid gap-1 rounded-lg bg-felt-soft p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={`h-11 rounded-md px-1 text-[0.8235rem] font-semibold disabled:opacity-60 ${value === o.value ? 'felt text-white' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`h-11 shrink-0 rounded-md border px-3 text-[0.8235rem] font-semibold ${active ? 'border-felt felt text-white' : 'border-edge-strong bg-card text-ink'}`}>
      {children}
    </button>
  )
}

/** Đang tải dữ liệu (mạng chậm): hiện chữ thay cho màn hình trống. */
export function Loading() {
  return (
    <main role="status" className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-5 text-[0.8824rem] text-muted">
      Đang tải…
    </main>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 border-l-4 border-chalk bg-card px-5 py-4">
      <span className="display text-[1.1765rem] font-semibold">{title}</span>
      {children && <span className="text-[0.8824rem] text-muted">{children}</span>}
    </div>
  )
}

/**
 * Lá bài: số ván ở góc trên trái và góc dưới phải (lộn ngược), chất to ở giữa.
 * Chất đổi theo số ván (♠ ♥ ♦ ♣) để các ván liền nhau trông khác nhau. Dấu hiệu của app.
 */
export function PlayingCard({ value, size = 44 }: { value: number; size?: number }) {
  const { s, red } = SUITS[(Math.max(1, value) - 1) % 4]
  const h = size * 1.4
  // Lá bài luôn trắng (cả giao diện tối) nên màu chất cố định.
  const color = red ? '#c8202f' : '#17201b'
  const corner = (flip: boolean) => (
    <span
      className="display absolute flex flex-col items-center leading-[0.9] font-bold"
      style={{ fontSize: size * 0.3, color, ...(flip ? { right: size * 0.08, bottom: size * 0.06, transform: 'rotate(180deg)' } : { left: size * 0.08, top: size * 0.06 }) }}
    >
      {value}
      <span style={{ fontSize: size * 0.22 }}>{s}{'︎'}</span>
    </span>
  )
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex shrink-0 items-center justify-center rounded-md border border-edge-strong bg-white shadow-[1px_2px_0_rgba(0,0,0,.12)]"
      style={{ width: size, height: h, transform: 'rotate(-4deg)' }}
    >
      {corner(false)}
      <span style={{ fontSize: size * 0.5, color, lineHeight: 1 }}>{s}{'︎'}</span>
      {corner(true)}
    </span>
  )
}

export function Title({ no, title, sub }: { no: number; title: string; sub?: string }) {
  return (
    <div className="flex items-center gap-3.5 pl-1">
      <PlayingCard value={no} />
      <div className="flex min-w-0 flex-col">
        <h1 className="display m-0 text-[1.6471rem] leading-tight font-bold">{title}</h1>
        {sub && <span className="text-[0.8235rem] text-muted">{sub}</span>}
      </div>
    </div>
  )
}

/**
 * Ô số có nút −/+; `typed` cho gõ trực tiếp. `compact`: nút hẹp hơn (34px) nhưng dấu −/+ to, đậm để ba ô
 * nằm vừa một hàng trên điện thoại mà vẫn dễ bấm; mặc định nút rộng 44px.
 */
export function Stepper({ value, onChange, label, min = 0, max = 99, typed, compact }: { value: number | null; onChange: (v: number | null) => void; label: string; min?: number; max?: number; typed?: boolean; compact?: boolean }) {
  const btn = `h-full shrink-0 ${compact ? 'w-8 text-[1.45rem] font-medium text-ink' : 'w-11 text-[1.1rem] text-muted'}`
  const step = (d: number) => onChange(Math.min(max, Math.max(min, (value ?? (d > 0 ? min - 1 : min + 1)) + d)))
  return (
    <div className="flex h-[2.7059rem] items-center rounded-lg border border-field bg-card focus-within:border-felt focus-within:ring-2 focus-within:ring-felt-soft">
      <button type="button" onClick={() => step(-1)} aria-label={`Bớt ${label}`} className={btn}>
        −
      </button>
      {typed ? (
        <input
          inputMode="numeric"
          aria-label={label}
          value={value ?? ''}
          placeholder="?"
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '')
            onChange(v === '' ? null : Math.min(max, Number(v)))
          }}
          className="w-full min-w-0 flex-1 bg-transparent text-center text-[1rem] font-semibold outline-none"
        />
      ) : (
        <span className="flex-1 text-center text-[1rem] font-semibold" aria-label={label}>
          {value ?? 0}
        </span>
      )}
      <button type="button" onClick={() => step(1)} aria-label={`Thêm ${label}`} className={btn}>
        +
      </button>
    </div>
  )
}

export function Balance({ v, className = '' }: { v: number; className?: string }) {
  return <span className={`font-bold whitespace-nowrap ${v > 0 ? 'text-go' : v < 0 ? 'text-amber-ink' : 'text-muted'} ${className}`}>{formatLa(v)}</span>
}

/** Thanh nút ghim ở đáy (dính khi cuộn), nằm trên thanh tab. */
export function SaveBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="h-16 shrink-0" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),6.4px)+57.6px)] z-10 border-t border-edge bg-paper">
        <div className="mx-auto flex max-w-md gap-2 px-5 py-3">{children}</div>
      </div>
    </>
  )
}

/** Cao bằng .btn-primary / .btn-secondary (3.0588rem) để ô nhập và nút đứng cạnh nhau luôn bằng nhau. */
export const inputCls = 'h-[3.0588rem] w-full rounded-lg border border-field bg-card px-3.5 text-[1rem] text-ink outline-none focus:border-felt focus:ring-2 focus:ring-felt-soft'

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex min-h-[3.1765rem] items-center gap-3 border-b border-hairline px-4 py-2 last:border-b-0 ${className}`}>{children}</div>
}
