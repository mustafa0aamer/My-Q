import { describe, expect, it } from 'vitest'
import { detectParagraphDirection, segmentMixedLine } from './bidiCore'

describe('Smart BiDi Direction & Token Isolation', () => {
  it('detects pure Arabic as RTL and pure English as LTR', () => {
    expect(detectParagraphDirection('مراجعة محاضرة بحوث العمليات')).toBe('rtl')
    expect(detectParagraphDirection('Implement WSPT scheduling engine')).toBe('ltr')
  })

  it('keeps Arabic sentences RTL even when they start with English technical terms', () => {
    expect(
      detectParagraphDirection('WSPT و ATC مقارنة بين معادلات الـ قبل الامتحان'),
    ).toBe('rtl')
    expect(
      detectParagraphDirection('Firebase ربط مشروع الـ مع Cloudflare Pages'),
    ).toBe('rtl')
  })

  it('isolates embedded English technical phrases, curly apostrophes, equations, and preserves trailing Arabic period', () => {
    const line =
      'التركيز على إثبات Smith’s Rule (WSPT) عند w=1 و p=1h على q.mydomain.com وتفعيل Firebase Google Auth.'
    const dir = detectParagraphDirection(line)
    expect(dir).toBe('rtl')

    const segments = segmentMixedLine(line, dir)
    const isolated = segments
      .filter((s) => s.isolatedDir === 'ltr')
      .map((s) => s.text)

    expect(isolated).toContain('Smith’s Rule (WSPT)')
    expect(isolated).toContain('w=1')
    expect(isolated).toContain('p=1h')
    expect(isolated).toContain('q.mydomain.com')
    expect(isolated).toContain('Firebase Google Auth')
    expect(segments[segments.length - 1]).toEqual({
      text: '.',
      isolatedDir: null,
    })
  })
})
