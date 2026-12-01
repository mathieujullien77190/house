import type { ReactNode } from 'react'
import {
  CELL_CLASS,
  CODE_CLASS,
  FIGURE_CLASS,
  HEAD_CELL_CLASS,
  HEADING_CLASS,
  LINK_CLASS,
  LIST_CLASS,
  MISSING_CLASS,
  MISSING_SCHEMA,
  PARAGRAPH_CLASS,
  PRE_CLASS,
  QUOTE_CLASS,
  RULE_CLASS,
  SUBLIST_CLASS,
  TABLE_CLASS,
  TABLE_WRAP_CLASS,
  WRAP_CLASS,
} from './constants'
import { internalTarget, parseMarkdown } from './helpers'
import type { Block, Inline, ListItem, MarkdownProps } from './types'

type LinkHandler = MarkdownProps['onLink']

const renderInline = (parts: Inline[], onLink: LinkHandler): ReactNode =>
  parts.map((part, i) => {
    if (part.kind === 'text') return part.text
    if (part.kind === 'code') return <code key={i} className={CODE_CLASS}>{part.text}</code>
    if (part.kind === 'strong') return <strong key={i}>{renderInline(part.children, onLink)}</strong>
    if (part.kind === 'em') return <em key={i}>{renderInline(part.children, onLink)}</em>
    const target = internalTarget(part.href)
    if (target === null) {
      return (
        <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          {renderInline(part.children, onLink)}
        </a>
      )
    }
    return (
      <a
        key={i}
        href={part.href}
        className={LINK_CLASS}
        onClick={
          onLink
            ? (event) => {
                event.preventDefault()
                onLink(target)
              }
            : undefined
        }
      >
        {renderInline(part.children, onLink)}
      </a>
    )
  })

const renderItems = (items: ListItem[], onLink: LinkHandler): ReactNode =>
  items.map((item, i) => (
    <li key={i}>
      {renderInline(item.content, onLink)}
      {item.children ? renderList(item.children.ordered, item.children.items, onLink, SUBLIST_CLASS) : null}
    </li>
  ))

const renderList = (ordered: boolean, items: ListItem[], onLink: LinkHandler, classes: { ordered: string; bullets: string }): ReactNode =>
  ordered ? <ol className={classes.ordered}>{renderItems(items, onLink)}</ol> : <ul className={classes.bullets}>{renderItems(items, onLink)}</ul>

const renderBlock = (block: Block, key: number, props: MarkdownProps): ReactNode => {
  const { onLink, schemas = {}, missingSchema = MISSING_SCHEMA } = props
  switch (block.kind) {
    case 'heading': {
      const Tag = `h${block.level}` as const
      return (
        <Tag key={key} className={HEADING_CLASS[block.level]}>
          {renderInline(block.content, onLink)}
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p key={key} className={PARAGRAPH_CLASS}>
          {renderInline(block.content, onLink)}
        </p>
      )
    case 'list':
      return <div key={key}>{renderList(block.ordered, block.items, onLink, LIST_CLASS)}</div>
    case 'code':
      return (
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
                    {renderInline(cell, onLink)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={CELL_CLASS}>
                      {renderInline(cell, onLink)}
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
              {renderInline(paragraph, onLink)}
            </p>
          ))}
        </blockquote>
      )
    case 'schema':
      return schemas[block.id] ? (
        <figure key={key} className={FIGURE_CLASS}>
          {schemas[block.id]}
        </figure>
      ) : (
        <p key={key} className={MISSING_CLASS}>
          {missingSchema} : {block.id}
        </p>
      )
    default:
      return <hr key={key} className={RULE_CLASS} />
  }
}

/** Un texte en Markdown simple, rendu sans bibliothèque : titres, paragraphes, listes, code, tableaux, encadrés, liens et schémas posés par le parent. */
const Markdown = (props: MarkdownProps) => {
  const blocks = parseMarkdown(props.source)
  return <div className={WRAP_CLASS}>{blocks.map((block, i) => renderBlock(block, i, props))}</div>
}

export default Markdown
