import { useMemo, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'

/*
 * Text the AI wrote, shown with its Markdown: bold, italics, lists, headings, quotes, links,
 * tables. A single line break stays a line break, as the AI meant it. Raw HTML is never
 * rendered, and images show their description only, so AI text cannot load anything.
 */
function WebLink({ href, children }: { href?: string; children?: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-link underline underline-offset-2 hover:text-link-hover focus-visible:focus-ring"
    >
      {children}
    </a>
  )
}

const COMPONENTS: Components = {
  p: ({ children }) => <p className="[&:not(:first-child)]:mt-2">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="line-through">{children}</del>,
  h1: ({ children }) => <p className="mt-3 text-heading-4 first:mt-0">{children}</p>,
  h2: ({ children }) => <p className="mt-3 text-heading-4 first:mt-0">{children}</p>,
  h3: ({ children }) => <p className="mt-3 text-label-md first:mt-0">{children}</p>,
  h4: ({ children }) => <p className="mt-2 text-label-md first:mt-0">{children}</p>,
  h5: ({ children }) => <p className="mt-2 text-label-md first:mt-0">{children}</p>,
  h6: ({ children }) => <p className="mt-2 text-label-md first:mt-0">{children}</p>,
  ul: ({ children }) => <ul className="mt-2 list-disc ps-5 first:mt-0">{children}</ul>,
  ol: ({ children }) => <ol className="mt-2 list-decimal ps-5 first:mt-0">{children}</ol>,
  li: ({ children }) => <li className="mt-1 first:mt-0">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mt-2 border-s-2 border-border-strong ps-3 text-text-secondary first:mt-0">
      {children}
    </blockquote>
  ),
  code: ({ children }) => (
    <code className="rounded-sm bg-bg-surface-muted px-1 font-mono text-[0.9em]">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="mt-2 overflow-x-auto rounded-md bg-bg-surface-muted p-3 whitespace-pre-wrap first:mt-0 [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-3 border-border-subtle" />,
  a: ({ href, children }) => <WebLink href={href}>{children}</WebLink>,
  img: ({ alt }) => (alt ? <span>{alt}</span> : null),
  // Rows parted by lines only, as a table reads in a chat.
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto first:mt-0">
      <table className="w-full border-collapse text-start">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-border-strong py-2 pe-6 text-start align-bottom font-semibold last:pe-0">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-border-subtle py-2 pe-6 align-top last:pe-0">{children}</td>
  ),
}

const PLUGINS = [remarkGfm, remarkBreaks]

// While text is still coming in, a blinking caret follows its last line.
const CARET =
  "[&>:last-child]:after:ms-[2px] [&>:last-child]:after:inline-block [&>:last-child]:after:h-[1em] [&>:last-child]:after:w-[2px] [&>:last-child]:after:animate-pulse [&>:last-child]:after:bg-ai-500 [&>:last-child]:after:align-text-bottom [&>:last-child]:after:content-['']"

/** A path inside the app, such as `/reports`, and never another site (`//host`). */
const isAppPath = (href: string | undefined): href is string =>
  Boolean(href?.startsWith('/') && !href.startsWith('//'))

export function MarkdownText({
  children,
  streaming = false,
  className,
  onAppLink,
}: {
  children: string
  streaming?: boolean
  className?: string
  /** Opens a link to a screen of the app in place; other links still open a new tab. */
  onAppLink?: (path: string) => void
}) {
  const components = useMemo<Components>(
    () =>
      onAppLink
        ? {
            ...COMPONENTS,
            a: ({ href, children: label }) =>
              isAppPath(href) ? (
                <a
                  href={href}
                  onClick={(event) => {
                    event.preventDefault()
                    onAppLink(href)
                  }}
                  className="text-link underline underline-offset-2 hover:text-link-hover focus-visible:focus-ring"
                >
                  {label}
                </a>
              ) : (
                <WebLink href={href}>{label}</WebLink>
              ),
          }
        : COMPONENTS,
    [onAppLink],
  )
  return (
    <div className={`break-words ${streaming ? CARET : ''} ${className ?? ''}`}>
      <ReactMarkdown remarkPlugins={PLUGINS} components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  )
}
