import type { ReactNode } from 'react'
import Mermaid from '@/components/Mermaid'
import {
  ANCHOR_PREFIX,
  CELL_CLASS,
  CODE_CLASS,
  HEAD_CELL_CLASS,
  HEADING_CLASS,
  LINK_CLASS,
  LIST_CLASS,
  MERMAID_LANG,
  PARAGRAPH_CLASS,
  PRE_CLASS,
  QUOTE_CLASS,
  RULE_CLASS,
  SUBLIST_CLASS,
  TABLE_CLASS,
  TABLE_WRAP_CLASS,
  WRAP_CLASS,
} from './constants'
import { isExternal } from './helpers'
import type { Block, Inline, ListItem, MarkdownProps } from './types'

type Links = Pick<MarkdownProps, 'resolve' | 'onLink'>

const renderInline = (parts: Inline[], links: Links): ReactNode =>
  parts.map((part, i) => {
    if (part.kind === 'text') return part.text
    if (part.kind === 'code') return <code key={i} className={CODE_CLASS}>{part.text}</code>
    if (part.kind === 'strong') return <strong key={i}>{renderInline(part.children, links)}</strong>
    if (part.kind === 'em') return <em key={i}>{renderInline(part.children, links)}</em>
    if (isExternal(part.href)) {
      return (
        <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          {renderInline(part.children, links)}
        </a>
      )
    }
    const target = links.resolve(part.href)
    // Un lien qui sort de la documentation (le dépôt, le code) ne mène nulle part ici : son texte seul.
    if (target === null) return <span key={i}>{renderInline(part.children, links)}</span>
    return (
      <a
        key={i}
        href={target}
        className={LINK_CLASS}
        onClick={(event) => {
          event.preventDefault()
          links.onLink(target)
        }}
      >
        {renderInline(part.children, links)}
      </a>
    )
  })

const renderItems = (items: ListItem[], links: Links): ReactNode =>
  items.map((item, i) => (
    <li key={i}>
      {renderInline(item.content, links)}
      {item.children ? renderList(item.children.ordered, item.children.items, links, SUBLIST_CLASS) : null}
    </li>
  ))

const renderList = (ordered: boolean, items: ListItem[], links: Links, classes: { ordered: string; bullets: string }): ReactNode =>
  ordered ? <ol className={classes.ordered}>{renderItems(items, links)}</ol> : <ul className={classes.bullets}>{renderItems(items, links)}</ul>

const renderBlock = (block: Block, key: number, links: Links, theme: MarkdownProps['theme']): ReactNode => {
  switch (block.kind) {
    case 'heading': {
      const Tag = `h${block.level}` as const
      return (
        <Tag key={key} id={`${ANCHOR_PREFIX}${block.id}`} className={HEADING_CLASS[block.level]}>
          {renderInline(block.content, links)}
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p key={key} className={PARAGRAPH_CLASS}>
          {renderInline(block.content, links)}
        </p>
      )
    case 'list':
      return <div key={key}>{renderList(block.ordered, block.items, links, LIST_CLASS)}</div>
    case 'code':
      return block.lang === MERMAID_LANG ? (
        <Mermaid key={key} code={block.text} theme={theme} />
      ) : (
        <pre key={key} className={PRE_CLASS} tabIndex={0}>
          <code>{block.text}</code>
        </pre>
      )
    case 'table':
      return (
        <div key={key} className={TABLE_WRAP_CLASS}>
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} className={HEAD_CELL_CLASS}>
                    {renderInline(cell, links)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={CELL_CLASS}>
                      {renderInline(cell, links)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'quote':
      return (
        <blockquote key={key} className={QUOTE_CLASS}>
          {block.paragraphs.map((paragraph, i) => (
            <p key={i} className={PARAGRAPH_CLASS}>
              {renderInline(paragraph, links)}
            </p>
          ))}
        </blockquote>
      )
    default:
      return <hr key={key} className={RULE_CLASS} />
  }
}

const MarkdownUI = ({ blocks, theme, resolve, onLink }: { blocks: Block[] } & Omit<MarkdownProps, 'source'>) => (
  <div className={WRAP_CLASS}>{blocks.map((block, i) => renderBlock(block, i, { resolve, onLink }, theme))}</div>
)

export default MarkdownUI
