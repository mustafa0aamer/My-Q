import React from 'react'
import {
  detectParagraphDirection,
  segmentMixedLine,
  type TextDir,
} from './bidiCore'

interface BidiTextProps {
  text: string
  fallbackDir?: TextDir
  className?: string
  as?: 'span' | 'div' | 'p' | 'h2' | 'h3'
}

export const BidiText: React.FC<BidiTextProps> = ({
  text,
  fallbackDir = 'rtl',
  className = '',
  as = 'div',
}) => {
  const lines = text.split('\n')

  if (as === 'span' && lines.length === 1) {
    const dir = detectParagraphDirection(lines[0], fallbackDir)
    const segments = segmentMixedLine(lines[0], dir)
    return (
      <span dir={dir} className={`bidi-block ${className}`.trim()}>
        {segments.map((seg, idx) =>
          seg.isolatedDir ? (
            <bdi
              key={idx}
              dir={seg.isolatedDir}
              className={
                seg.isolatedDir === 'ltr' ? 'bidi-token-ltr' : 'bidi-token-rtl'
              }
            >
              {seg.text}
            </bdi>
          ) : (
            <React.Fragment key={idx}>{seg.text}</React.Fragment>
          ),
        )}
      </span>
    )
  }

  const Tag = as
  if (lines.length === 1) {
    const dir = detectParagraphDirection(lines[0], fallbackDir)
    const segments = segmentMixedLine(lines[0], dir)
    return (
      <Tag dir={dir} className={`bidi-block ${className}`.trim()}>
        {segments.map((seg, idx) =>
          seg.isolatedDir ? (
            <bdi
              key={idx}
              dir={seg.isolatedDir}
              className={
                seg.isolatedDir === 'ltr' ? 'bidi-token-ltr' : 'bidi-token-rtl'
              }
            >
              {seg.text}
            </bdi>
          ) : (
            <React.Fragment key={idx}>{seg.text}</React.Fragment>
          ),
        )}
      </Tag>
    )
  }

  return (
    <div className={`bidi-multiline ${className}`.trim()}>
      {lines.map((line, lineIdx) => {
        const dir = detectParagraphDirection(line, fallbackDir)
        const segments = segmentMixedLine(line, dir)
        return (
          <p key={lineIdx} dir={dir} className="bidi-line">
            {line.length === 0 ? (
              '\u00A0'
            ) : (
              segments.map((seg, segIdx) =>
                seg.isolatedDir ? (
                  <bdi
                    key={segIdx}
                    dir={seg.isolatedDir}
                    className={
                      seg.isolatedDir === 'ltr'
                        ? 'bidi-token-ltr'
                        : 'bidi-token-rtl'
                    }
                  >
                    {seg.text}
                  </bdi>
                ) : (
                  <React.Fragment key={segIdx}>{seg.text}</React.Fragment>
                ),
              )
            )}
          </p>
        )
      })}
    </div>
  )
}
