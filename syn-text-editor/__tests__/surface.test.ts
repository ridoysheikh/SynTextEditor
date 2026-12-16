import { describe, expect, it } from 'vitest'
// @ts-expect-error -- this package carries no Node typings; vitest runs in Node
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../styles/layout.css', import.meta.url), 'utf8')

// jsdom has no layout, so the rule that makes the whole writing area the editor is pinned in the stylesheet.
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`)
  expect(at, `${selector} is in layout.css`).toBeGreaterThan(-1)
  return css.slice(at, css.indexOf('}', at))
}

describe('writing surface', () => {
  it('fills the writing area, so a click below the last line still lands in the text', () => {
    expect(rule('.se-scroll')).toMatch(/display:\s*flex/)
    expect(rule('.se-scroll')).toMatch(/flex-direction:\s*column/)
    expect(rule('.se-surface')).toMatch(/flex:\s*1 0 auto/)
  })

  it('does not take its height from a wrapper that has none', () => {
    expect(rule('.se-surface')).not.toMatch(/min-height:\s*inherit/)
  })
})
