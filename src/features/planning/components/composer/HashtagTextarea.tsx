import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { FaHashtag } from 'react-icons/fa6'
import { Button, Popover, Textarea, type TextareaProps } from '@/shared/ui'
import {
  useHashtagHistory,
  useHashtagSuggestions,
  usePickHashtag,
  type HashtagSuggestion,
} from '../../api'
import {
  activeHashtag,
  formatPostCount,
  hashtagParts,
  HASHTAG_QUERY_MIN,
  hasTouchingHashtag,
  insertHashtag,
  setHashtagsApart,
  startHashtag,
  startsLike,
} from '../../model'

const TYPING_PAUSE_MS = 400

/** A suggestion with its figures, or one from this person's history, which has only a name. */
type Choice = Pick<HashtagSuggestion, 'name'> & Partial<HashtagSuggestion>

/** Text styles that decide where each letter falls; the coloured copy must share them all. */
const COPIED_STYLES = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontFeatureSettings',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textIndent',
  'tabSize',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderLeftWidth',
] as const

function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return settled
}

/**
 * A caption field that suggests hashtags with their number of posts while one is typed, and colours the ones
 * TikTok will recognise. The colours come from a copy of the text laid exactly behind the field,
 * whose own letters are see-through. Below it are the hashtags this person used before, which are
 * also listed as soon as `#` is typed.
 */
export function HashtagTextarea({
  bar = (hashtags) => hashtags,
  value = '',
  className = '',
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: Omit<TextareaProps, 'defaultValue' | 'label' | 'hint'> & {
  /** What stands under the field, around the hashtags to pick from. */
  bar?: (hashtags: ReactNode) => ReactNode
}) {
  const { t } = useTranslation('planning')
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const nextCaret = useRef<number | null>(null)
  const [caret, setCaret] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  /** Where the hashtag starts whose list was closed with Escape or a click elsewhere. */
  const [closedAt, setClosedAt] = useState<number | null>(null)
  const [width, setWidth] = useState(0)

  const field = () => rootRef.current?.querySelector('textarea') ?? null
  const active = focused && caret !== null ? activeHashtag(value, caret) : null
  const typed = active && active.query.length >= HASHTAG_QUERY_MIN ? active.query : null
  const settled = useDebounced(typed, TYPING_PAUSE_MS)
  const suggestions = useHashtagSuggestions(typed === null ? null : settled)
  const pick = usePickHashtag()
  const used = new Set(
    hashtagParts(value)
      .filter((part) => part.hashtag)
      .map((part) => part.text.slice(1).toLowerCase()),
  )
  // Offering one the caption already has would only repeat it.
  const history: Choice[] = (useHashtagHistory().data ?? []).filter(
    (item) => !used.has(item.name.toLowerCase()),
  )
  const found: Choice[] = typed === null ? [] : (suggestions.data ?? [])
  // Until suggestions arrive, or when there are none, the ones used before that fit.
  const fromHistory = active !== null && found.length === 0
  const items = fromHistory ? history.filter((item) => startsLike(item.name, active.query)) : found
  const open = items.length > 0 && active?.start !== closedAt
  const chosen = Math.min(highlighted, items.length - 1)

  useEffect(() => setHighlighted(0), [settled, fromHistory])
  // Another hashtag may show its list again.
  useEffect(() => {
    if (!active) setClosedAt(null)
  }, [active === null])

  useLayoutEffect(() => {
    const textarea = field()
    const copy = copyRef.current
    if (!textarea || !copy) return
    const align = () => {
      const style = window.getComputedStyle(textarea)
      for (const name of COPIED_STYLES) copy.style[name] = style[name]
      copy.style.borderStyle = 'solid'
      copy.style.borderColor = 'transparent'
      // Without the scrollbar, so lines break at the same places.
      copy.style.width = `${textarea.clientWidth + parseFloat(style.borderLeftWidth || '0')}px`
      copy.scrollTop = textarea.scrollTop
      setWidth(textarea.clientWidth)
    }
    align()
    const scroll = () => {
      copy.scrollTop = textarea.scrollTop
    }
    textarea.addEventListener('scroll', scroll)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(align)
    observer?.observe(textarea)
    void document.fonts?.ready.then(align)
    return () => {
      textarea.removeEventListener('scroll', scroll)
      observer?.disconnect()
    }
  }, [])

  // The scrollbar comes and goes with the text, and a chosen hashtag moves the caret.
  useLayoutEffect(() => {
    const textarea = field()
    if (!textarea) return
    if (nextCaret.current !== null) {
      textarea.focus()
      textarea.setSelectionRange(nextCaret.current, nextCaret.current)
      setCaret(nextCaret.current)
      nextCaret.current = null
    }
    const copy = copyRef.current
    if (!copy) return
    copy.style.width = `${textarea.clientWidth + parseFloat(copy.style.borderLeftWidth || '0')}px`
    copy.scrollTop = textarea.scrollTop
  }, [value])

  const followCaret = () => {
    const textarea = field()
    if (!textarea) return
    setCaret(textarea.selectionStart === textarea.selectionEnd ? textarea.selectionStart : null)
  }

  const write = (next: { text: string; caret: number }) => {
    if (props.maxLength !== undefined && next.text.length > props.maxLength) return
    nextCaret.current = next.caret
    // The form reads the text off the event, as when it is typed.
    onChange?.({
      target: { value: next.text },
      currentTarget: { value: next.text },
    } as ChangeEvent<HTMLTextAreaElement>)
  }

  const choose = (item: Choice) => {
    if (!active) return
    write(insertHashtag(value, active, item.name))
    if (item.id) pick.mutate(item.id)
  }

  /** Where a button puts its hashtag: at the caret, or at the end when the field was not used. */
  const place = Math.min(caret ?? value.length, value.length)
  const add = (name: string) => {
    const current = activeHashtag(value, place)
    const word = current ? value.slice(current.start + 1, current.end) : ''
    // One being typed is completed; a finished one stays and the new one goes after it.
    const at = current?.end ?? place
    write(
      insertHashtag(
        value,
        current && startsLike(name, word) ? current : { start: at, end: at, query: '' },
        name,
      ),
    )
  }
  const start = () => {
    setClosedAt(null)
    const current = activeHashtag(value, place)
    if (current && current.end === current.start + 1) field()?.focus()
    else write(startHashtag(value, current?.end ?? place))
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter while a Vietnamese or Japanese keyboard is composing only ends the word.
    if (open && !event.nativeEvent.isComposing) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        setHighlighted((chosen + step + items.length) % items.length)
        return
      }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        choose(items[chosen]!)
        return
      }
    }
    onKeyDown?.(event)
  }

  const hashtags = (
    <div
      className="flex min-w-0 flex-1 items-center gap-1"
      // Keeps the caret in the field.
      onMouseDown={(event) => event.preventDefault()}
    >
      <Button
        variant="ghost"
        size="sm"
        className="shrink-0"
        icon={<FaHashtag aria-hidden className="text-icon-md" />}
        title={t('composer.hashtag.add')}
        aria-label={t('composer.hashtag.add')}
        onClick={start}
      />
      {history.length ? (
        <div
          role="group"
          aria-label={t('composer.hashtag.history')}
          title={t('composer.hashtag.history')}
          // Fades out at the end, where more can be scrolled to.
          className="flex min-w-0 flex-1 gap-1 overflow-x-auto overscroll-x-contain pe-4 [mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {history.map((item) => (
            <button
              key={item.name}
              type="button"
              className="shrink-0 cursor-pointer rounded-full bg-bg-surface-muted px-2 py-1 text-caption text-text-secondary transition-colors hover:text-text-primary"
              onClick={() => add(item.name)}
            >
              #{item.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )

  return (
    <Popover
      placement="bottomLeft"
      open={open}
      onOpenChange={(next) => {
        if (!next && active) setClosedAt(active.start)
      }}
      content={
        <ul
          id={listId}
          role="listbox"
          aria-label={t('composer.hashtag.suggestions')}
          style={{ width }}
          className="max-h-[320px] max-w-full overflow-y-auto overscroll-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          // Keeps the caret in the field.
          onMouseDown={(event) => event.preventDefault()}
        >
          {fromHistory ? (
            <li role="presentation" className="px-3 py-2 text-caption text-text-tertiary">
              {t('composer.hashtag.history')}
            </li>
          ) : null}
          {items.map((item, index) => (
            <li
              key={item.id ?? item.name}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === chosen}
              ref={(node) => {
                // Keeps the one chosen with the arrow keys in sight.
                if (index === chosen) node?.scrollIntoView?.({ block: 'nearest' })
              }}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-md px-3 py-2 ${index === chosen ? 'bg-bg-surface-subtle' : ''}`}
              onMouseMove={() => setHighlighted(index)}
              onClick={() => choose(item)}
            >
              <span className="min-w-0 truncate text-label-md text-text-primary">#{item.name}</span>
              {item.videoCount === undefined ? null : (
                <span className="shrink-0 text-caption tabular-nums text-text-tertiary">
                  {t('composer.hashtag.posts', { posts: formatPostCount(item.videoCount) })}
                </span>
              )}
            </li>
          ))}
        </ul>
      }
    >
      {/* The card around the field already shows focus, so the popover adds no ring of its own. */}
      <div ref={rootRef} className="min-w-0 !ring-0" onSelect={followCaret}>
        <div className="relative">
          <div
            ref={copyRef}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 start-0 select-none overflow-hidden whitespace-pre-wrap break-words text-text-primary"
          >
            {hashtagParts(value).map((part, index) =>
              part.hashtag ? (
                <span key={index} className="text-link">
                  {part.text}
                </span>
              ) : (
                part.text
              ),
            )}
            {/* A last empty line only takes up room when something follows it. */}
            {'\u200b'}
          </div>
          <Textarea
            {...props}
            value={value}
            className={`relative !bg-transparent !text-transparent caret-text-primary ${className}`}
            onFocus={(event) => {
              setFocused(true)
              followCaret()
              onFocus?.(event)
            }}
            onBlur={(event) => {
              setFocused(false)
              onBlur?.(event)
            }}
            onChange={(event) => {
              setCaret(event.target.selectionStart)
              onChange?.(event)
            }}
            onKeyDown={handleKeyDown}
          />
        </div>
        {bar(props.disabled ? null : hashtags)}
      </div>
    </Popover>
  )
}

/** Says when hashtags touch something, and sets them apart when asked: never on its own. */
export function HashtagTouchingNote({
  caption,
  onFix,
}: {
  caption: string
  onFix: (caption: string) => void
}) {
  const { t } = useTranslation('planning')
  return hasTouchingHashtag(caption) ? (
    <div role="status" className="flex flex-wrap items-center gap-2">
      <span className="min-w-0 flex-1 text-caption text-warning-700">
        {t('composer.hashtag.touching')}
      </span>
      <Button size="sm" onClick={() => onFix(setHashtagsApart(caption))}>
        {t('composer.hashtag.setApart')}
      </Button>
    </div>
  ) : null
}
