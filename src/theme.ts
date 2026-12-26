import { useSyncExternalStore } from 'react'

/**
 * Theme Tết: đỏ son, vàng, cành mai ở đầu trang. Bật tắt trong Setting, chỉ áp dụng trên máy này (lưu ở localStorage).
 * Bật thì gắn `data-theme="tet"` lên <html>; màu và hình trang trí nằm trong index.css.
 */
const KEY = 'bia.theme.tet'
const META = { tet: '#A3161F', base: '#0F5236' }
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function apply(on: boolean) {
  if (on) document.documentElement.dataset.theme = 'tet'
  else delete document.documentElement.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? META.tet : META.base)
}

let tet = read()
apply(tet)

export function setTet(on: boolean) {
  tet = on
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    /* trình duyệt chặn lưu: vẫn đổi cho lần mở này */
  }
  apply(on)
  listeners.forEach((l) => l())
}

export function useTet(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => tet,
  )
}
