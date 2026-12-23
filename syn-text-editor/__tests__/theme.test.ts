import { expect, it } from 'vitest'
// @ts-expect-error -- this package carries no Node typings; vitest runs in Node
import { readFileSync } from 'node:fs'

const css: string = readFileSync(new URL('../styles/theme.css', import.meta.url), 'utf8')

const variables = (from: string) => {
  const at = css.indexOf(from)
  expect(at, `${from} is in theme.css`).toBeGreaterThan(-1)
  const block = css.slice(at, css.indexOf('}', at))
  return Object.fromEntries([...block.matchAll(/(--se-[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.replace(/\s+/g, ' ')]))
}

// CSS cannot share the palette with a media query, so theme.css writes it twice.
it('uses the same palette for dark and for auto in a dark system', () => {
  const dark = variables('.se-root.se-dark')
  expect(Object.keys(dark).length).toBeGreaterThan(50)
  expect(variables('.se-root.se-auto')).toEqual(dark)
})
