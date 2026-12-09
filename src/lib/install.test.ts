import { describe, expect, it } from 'vitest'
import { detectEnv, inAppName } from './install'

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  iphoneFacebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.40.107;FBBV/1;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBLC/vi_VN;FBOP/5]',
  iphoneZalo: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/24.11',
  iphoneMessenger: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/MessengerForiOS;FBAV/485.0]',
  ipadDesktopMode: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidZalo: 'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Zalo android/12010',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

describe('detectEnv', () => {
  it('đã cài thì không hướng dẫn', () => {
    expect(detectEnv(UA.iphoneSafari, { standalone: true })).toBe('standalone')
  })
  it('trình duyệt trong Facebook, Zalo, Messenger phải mở bằng trình duyệt ngoài', () => {
    expect(detectEnv(UA.iphoneFacebook, { standalone: false })).toBe('in-app')
    expect(detectEnv(UA.iphoneZalo, { standalone: false })).toBe('in-app')
    expect(detectEnv(UA.androidZalo, { standalone: false })).toBe('in-app')
    expect(inAppName(UA.iphoneFacebook)).toBe('Facebook')
    expect(inAppName(UA.iphoneMessenger)).toBe('Messenger')
    expect(inAppName(UA.androidZalo)).toBe('Zalo')
    expect(inAppName(UA.iphoneSafari)).toBeNull()
  })
  it('iPhone, iPad dùng Chia sẻ → Thêm vào MH chính', () => {
    expect(detectEnv(UA.iphoneSafari, { standalone: false })).toBe('ios')
    expect(detectEnv(UA.iphoneChrome, { standalone: false })).toBe('ios')
    expect(detectEnv(UA.ipadDesktopMode, { standalone: false, maxTouchPoints: 5 })).toBe('ios')
  })
  it('Android và máy tính', () => {
    expect(detectEnv(UA.androidChrome, { standalone: false })).toBe('android')
    expect(detectEnv(UA.macChrome, { standalone: false, maxTouchPoints: 0 })).toBe('desktop')
  })
})
