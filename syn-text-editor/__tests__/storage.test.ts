import { describe, expect, it } from 'vitest'
import { kindOfPath } from '../core/storage'

describe('kindOfPath', () => {
  it.each(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg', 'bmp'])('reads .%s as an image', (ext) => {
    expect(kindOfPath(`https://x.com/a.${ext}`)).toBe('image')
  })
  it.each(['mp4', 'webm', 'ogg', 'ogv', 'mov', 'm4v'])('reads .%s as a video', (ext) => {
    expect(kindOfPath(`https://x.com/a.${ext}`)).toBe('video')
  })
  it('ignores case, the query and the hash', () => {
    expect(kindOfPath('https://x.com/A.PNG?w=1.5#top.mp4')).toBe('image')
  })
  it('reads other extensions as a file, and none as null', () => {
    expect(kindOfPath('https://x.com/a.pdf')).toBe('file')
    expect(kindOfPath('https://x.com/photo')).toBeNull()
  })
})
