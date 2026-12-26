import { useSyncExternalStore } from 'react'
import { backend } from './data/store'

/**
 * Theme Tết: đỏ son, vàng, cành mai ở đầu trang. Super Admin bật tắt trong Setting cho cả app (config/app).
 * Bật thì gắn `data-theme="tet"` lên <html>; màu và hình trang trí nằm trong index.css.
 * Giá trị lần trước lưu trên máy để mở app không bị nháy màu trong lúc chờ tải cấu hình.
 */
const CACHE = 'bia.theme.tet'
const META = { tet: '#A3161F', base: '#0F5236' }
const listeners = new Set<() => void>()

function cached(): boolean {
  try {
    return localStorage.getItem(CACHE) === '1'
  } catch {
    return false
  }
}

function apply(on: boolean) {
  if (on) document.documentElement.dataset.theme = 'tet'
  else delete document.documentElement.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? META.tet : META.base)
}

let tet = cached()
apply(tet)
backend.watchConfig((c) => {
  const on = !!c.tet
  if (on === tet) return
  tet = on
  try {
    localStorage.setItem(CACHE, on ? '1' : '0')
  } catch {
    /* không lưu được thì lần sau chờ tải cấu hình */
  }
  apply(on)
  listeners.forEach((l) => l())
})

/** Super Admin bật tắt theme Tết cho cả app. */
export const setTet = (on: boolean) => backend.setConfig({ tet: on })

export function useTet(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => tet,
  )
}
