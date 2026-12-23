// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveContextItems } from '../contextMenu'
import { SynTextEditor, type ContextMenuContext } from '../SynTextEditor'
import { copyText } from '../view/copy'

const allowCopy = (ok: boolean) => {
  const exec = vi.fn(() => ok)
  Object.defineProperty(document, 'execCommand', { value: exec, configurable: true })
  return exec
}
afterEach(() => { Reflect.deleteProperty(document, 'execCommand') })

// jsdom has no navigator.clipboard, like a page served over http.
describe('copying without the Clipboard API', () => {
  it('falls back to execCommand', async () => {
    const exec = allowCopy(true)
    expect(await copyText('hello')).toBe(true)
    expect(exec).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('puts the selection back', async () => {
    document.body.innerHTML = '<p>hello world</p>'
    const text = document.querySelector('p')!.firstChild!
    const sel = document.getSelection()!
    sel.setBaseAndExtent(text, 5, text, 2)
    // A browser moves the selection into the textarea.
    allowCopy(true).mockImplementation(() => { sel.removeAllRanges(); return true })
    await copyText('x')
    expect([sel.anchorNode, sel.anchorOffset, sel.focusOffset]).toEqual([text, 5, 2])
  })

  const copyLink = (editor: SynTextEditor) => {
    const ctx = { editor, target: 'link', link: 'https://x.com', readOnly: false, hasSelection: false, index: 0, x: 0, y: 0 } as unknown as ContextMenuContext
    const item = resolveContextItems(ctx)!.find((i) => typeof i === 'object' && i.id === 'copyLink')
    if (!item || typeof item === 'string') throw new Error('no copyLink item')
    item.onSelect?.(ctx)
  }

  it('copies a link from the context menu', () => {
    const exec = allowCopy(true)
    copyLink(new SynTextEditor())
    expect(exec).toHaveBeenCalledWith('copy')
  })

  it('reports a refused copy', async () => {
    allowCopy(false)
    const editor = new SynTextEditor()
    const fail = vi.spyOn(editor, 'fail').mockImplementation(() => {})
    copyLink(editor)
    await vi.waitFor(() => expect(fail).toHaveBeenCalledOnce())
  })
})
