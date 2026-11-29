import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { posterKeyAction, swipeDirection, swipeIntent, type PosterAction, type SwipePoint } from './discovery'

const control = 'a[href], button, input, textarea, select, label, summary, iframe, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="textbox"], [role="combobox"], [role="slider"], [role="spinbutton"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="grid"], [role="tree"], [role="listbox"], [role="menu"], [role="tablist"]'
const modal = 'dialog[open], [aria-modal="true"]'
const resting = 'translate3d(0, 0, 0) rotate(0deg)'
const settleEase = 'cubic-bezier(.16, 1, .3, 1)'
const transform = (x: number, y: number, tilt = 0) => `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`
const point = (event: { clientX: number; clientY: number }): SwipePoint => ({ x: event.clientX, y: event.clientY })

interface Gesture {
  source: 'pointer' | 'touch'
  id: number
  origin: SwipePoint
  touch: boolean
  anchor: number
  axis: ReturnType<typeof swipeIntent>
}

interface DeckOptions {
  active: () => boolean
  key: () => string | undefined
  reduced: () => boolean
  canAct: (action: PosterAction) => boolean
  canReplace: () => boolean
  act: (action: PosterAction) => boolean | Promise<boolean>
}

export function usePosterSwipe(options: DeckOptions) {
  const stage = ref<HTMLElement | null>(null)
  const sheet = ref<HTMLElement | null>(null)
  const cue = ref<PosterAction | null>(null)
  const phase = ref<'idle' | 'dragging' | 'leaving'>('idle')
  let gesture: Gesture | null = null
  let motion: Animation | undefined
  let version = 0
  let queuedBrowse: 'next' | 'previous' | null = null
  let offset = { x: 0, y: 0, tilt: 0 }

  function animate(card: HTMLElement, from: string, to: string, duration: number, easing: string) {
    motion?.cancel()
    motion = card.animate?.([{ transform: from }, { transform: to }], { duration, easing, fill: 'both' })
    const current = motion
    if (!current) return null
    // An interruption is expected (new gesture, filter, route, or motion setting).
    return current.finished.then(() => true, () => false)
  }

  function settle(card: HTMLElement, from: string, duration: number) {
    const playback = animate(card, from, resting, duration, settleEase)
    const current = motion
    void playback?.then(finished => {
      if (finished && motion === current) {
        motion?.cancel()
        motion = undefined
      }
    })
  }

  function snapBack() {
    const card = sheet.value
    const { x, y, tilt } = offset
    gesture = null
    cue.value = null
    phase.value = 'idle'
    offset = { x: 0, y: 0, tilt: 0 }
    if (!card) return
    card.style.removeProperty('transform')
    if (!options.reduced() && (x || y)) settle(card, transform(x, y, tilt), 170)
  }

  function reset() {
    version += 1
    queuedBrowse = null
    motion?.cancel()
    motion = undefined
    gesture = null
    cue.value = null
    phase.value = 'idle'
    offset = { x: 0, y: 0, tilt: 0 }
    sheet.value?.style.removeProperty('transform')
  }

  async function perform(action: PosterAction) {
    const eventKey = options.key()
    const card = sheet.value
    if (!options.active() || !card || !eventKey || !options.canAct(action)) {
      if (gesture) snapBack()
      return
    }
    if (phase.value === 'leaving') {
      // Honor a quick follow-up browse command without replaying stale writes or navigation.
      if (action === 'next' || action === 'previous') queuedBrowse = action
      return
    }
    const currentVersion = ++version
    const before = offset
    const bounds = stage.value?.getBoundingClientRect()
    const canLeave = action !== 'less' || options.canReplace()
    const stillCurrent = () => currentVersion === version && options.active()
    gesture = null
    phase.value = 'leaving'
    cue.value = action
    try {
      if (!options.reduced() && canLeave && bounds) {
        const gutter = 50
        const exit = {
          next: transform(before.x * 1.3, -bounds.bottom - gutter, before.tilt || -3),
          previous: transform(before.x * 1.3, window.innerHeight - bounds.top + gutter, before.tilt || 3),
          detail: transform(window.innerWidth - bounds.left + gutter, before.y * 1.4, 14),
          less: transform(-bounds.right - gutter, before.y * 1.4, -14),
        }[action]
        const playback = animate(card, transform(before.x, before.y, before.tilt), exit, 180, 'cubic-bezier(.38, .05, .74, .52)')
        if (playback && !(await playback)) return
      } else if (!options.reduced() && (before.x || before.y)) {
        card.style.removeProperty('transform')
        settle(card, transform(before.x, before.y, before.tilt), 170)
      }
      if (!stillCurrent() || options.key() !== eventKey) return
      const replaced = await options.act(action)
      // The next ticket is already visible beneath the outgoing one. Its interactive copy takes over in place.
      if (stillCurrent() && replaced) await nextTick()
    } finally {
      if (currentVersion === version) {
        if (canLeave) {
          motion?.cancel()
          motion = undefined
          card.style.removeProperty('transform')
        }
        cue.value = null
        phase.value = 'idle'
        offset = { x: 0, y: 0, tilt: 0 }
        const queued = queuedBrowse
        queuedBrowse = null
        if (queued) void perform(queued)
      }
    }
  }

  function begin(event: Event, origin: SwipePoint, source: Gesture['source'], id: number, touch: boolean) {
    const target = event.target
    const card = sheet.value
    if (!options.active() || phase.value === 'leaving' || !card || !(target instanceof Element) || (target !== stage.value && !card.contains(target))) return false
    if (target.closest(`${control}, video[controls], audio[controls], [data-no-swipe]`)) return false
    // Leave browser back/forward gestures near the edge alone.
    if (touch && (origin.x < 24 || origin.x > window.innerWidth - 24)) return false
    const bounds = stage.value?.getBoundingClientRect()
    const anchor = bounds?.width ? (origin.x - bounds.left) / bounds.width - .5 : 0
    gesture = { source, id, origin, touch, anchor, axis: null }
    return true
  }

  function move(position: SwipePoint, event?: TouchEvent) {
    if (!gesture) return
    const x = position.x - gesture.origin.x
    const y = position.y - gesture.origin.y
    gesture.axis ??= swipeIntent(x, y, gesture.touch)
    if (gesture.axis !== 'sheet') return
    if (event && !event.cancelable) { snapBack(); return }
    event?.preventDefault()
    if (phase.value !== 'dragging') {
      motion?.cancel()
      phase.value = 'dragging'
    }
    const tilt = Math.max(-12, Math.min(12, x / 15 + Math.min(0, y) * gesture.anchor / 13))
    offset = { x, y, tilt }
    if (sheet.value && !options.reduced()) sheet.value.style.transform = transform(x, y, tilt)
    const action = swipeDirection(gesture.origin, position)
    cue.value = action && options.canAct(action) ? action : null
  }

  function finish(position: SwipePoint) {
    if (!gesture) return
    const { axis, origin, touch } = gesture
    const action = axis === 'page' || (!axis && swipeIntent(position.x - origin.x, position.y - origin.y, touch) === 'page')
      ? null : swipeDirection(origin, position)
    if (action) void perform(action)
    else snapBack()
  }

  function startPointer(event: PointerEvent) {
    if (gesture || event.button !== 0) return
    // Native touch events take over if delivered; pointer-only automation and pens use the same threshold.
    begin(event, point(event), 'pointer', event.pointerId, event.pointerType === 'touch')
  }
  function isPointer(event: PointerEvent) {
    return gesture?.source === 'pointer' && gesture.id === event.pointerId
  }
  function movePointer(event: PointerEvent) {
    if (!isPointer(event)) return
    if (event.isTrusted && event.pointerType === 'mouse' && !(event.buttons & 1)) { snapBack(); return }
    move(point(event))
  }
  function endPointer(event: PointerEvent) { if (isPointer(event)) finish(point(event)) }
  function cancelPointer(event: PointerEvent) { if (isPointer(event)) snapBack() }

  function startTouch(event: TouchEvent) {
    if (event.touches.length !== 1) {
      if (gesture?.touch) snapBack()
      return
    }
    if (gesture && !(gesture.source === 'pointer' && gesture.touch)) return
    const first = event.changedTouches[0]
    if (first) begin(event, point(first), 'touch', first.identifier, true)
  }
  function findTouch(event: TouchEvent) {
    const current = gesture
    if (current?.source !== 'touch') return undefined
    return Array.from(event.changedTouches).find(touch => touch.identifier === current.id)
  }
  function moveTouch(event: TouchEvent) {
    if (event.touches.length > 1) { if (gesture?.touch) snapBack(); return }
    const touch = findTouch(event)
    if (touch) move(point(touch), event)
  }
  function endTouch(event: TouchEvent) {
    const touch = findTouch(event)
    if (touch) finish(point(touch))
  }
  function cancelTouch(event: TouchEvent) { if (findTouch(event)) snapBack() }
  function cancelDrag() { if (gesture) snapBack() }

  function onKey(event: KeyboardEvent) {
    const action = posterKeyAction(event.key)
    if (!action || !options.active() || !options.canAct(action) || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.composedPath().some(target => target instanceof Element && target.matches(`${control}, audio, video, dialog, [role="dialog"]`) && !target.matches('[data-poster-action], [data-view-event]'))) return
    if ([...document.querySelectorAll(modal)].some(target => target.getClientRects().length > 0)) return
    event.preventDefault()
    if (event.repeat && (action === 'detail' || action === 'less')) return
    void perform(action)
  }

  // iOS WebKit supports only non-directional touch-action. Claim a touch in the first
  // cancellable move when it goes up or sideways, never when it starts down the page.
  watch(stage, (element, previous) => {
    previous?.removeEventListener('touchmove', moveTouch)
    element?.addEventListener('touchmove', moveTouch, { passive: false })
  })
  watch(options.reduced, reduced => { if (reduced) reset() })
  onMounted(() => {
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointermove', movePointer)
    window.addEventListener('pointerup', endPointer)
    window.addEventListener('pointercancel', cancelPointer)
    window.addEventListener('blur', cancelDrag)
  })
  onBeforeUnmount(() => {
    stage.value?.removeEventListener('touchmove', moveTouch)
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('pointermove', movePointer)
    window.removeEventListener('pointerup', endPointer)
    window.removeEventListener('pointercancel', cancelPointer)
    window.removeEventListener('blur', cancelDrag)
    reset()
  })

  return { stage, sheet, phase, cue, perform, reset, startPointer, startTouch, endTouch, cancelTouch, cancelDrag }
}
