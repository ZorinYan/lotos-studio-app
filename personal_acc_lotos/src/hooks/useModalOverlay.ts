import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { useBodyScrollLock } from './useBodyScrollLock'

const SWIPE_CLOSE_THRESHOLD_PX = 72
const SHEET_MS = 280
const SHEET_TRANSITION = `transform ${SHEET_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`
const BACKDROP_TRANSITION = `opacity ${SHEET_MS}ms ease`
const CLICK_THROUGH_GUARD_MS = 550

let activeGuard: HTMLDivElement | null = null
let guardTimer: number | null = null

function installClickThroughGuard(): void {
  if (typeof document === 'undefined') return

  if (guardTimer != null) {
    window.clearTimeout(guardTimer)
    guardTimer = null
  }
  if (activeGuard) {
    activeGuard.remove()
    activeGuard = null
  }

  const blocker = document.createElement('div')
  blocker.setAttribute('aria-hidden', 'true')
  blocker.dataset.lotosSheetGuard = 'true'
  Object.assign(blocker.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483647',
    touchAction: 'none',
    cursor: 'default',
  })

  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }

  for (const type of [
    'pointerdown',
    'pointerup',
    'pointercancel',
    'click',
    'touchstart',
    'touchmove',
    'touchend',
    'mousedown',
    'mouseup',
  ]) {
    blocker.addEventListener(type, swallow, { capture: true })
  }

  document.body.appendChild(blocker)
  activeGuard = blocker
  guardTimer = window.setTimeout(() => {
    blocker.remove()
    if (activeGuard === blocker) {
      activeGuard = null
    }
    guardTimer = null
  }, CLICK_THROUGH_GUARD_MS)
}

/**
 * Закрывает sheet и на короткое время перехватывает pointer/click,
 * чтобы тот же тап не попал в карточку под модалкой (click-through).
 */
export function dismissSheetSafely(onClose: () => void): void {
  installClickThroughGuard()
  onClose()
}

function findBackdrop(sheet: HTMLElement): HTMLElement | null {
  const root = sheet.closest('.lotos-modal, .schedule-modal, .record-modal, .abonement-modal, .rebook-modal, .reschedule-modal')
  if (!root) return null
  return root.querySelector<HTMLElement>('[class*="__backdrop"]')
}

/**
 * Плавное закрытие sheet вниз (как при открытии), затем onClose.
 */
export function animateSheetClose(
  sheet: HTMLElement | null | undefined,
  onClose: () => void,
): void {
  installClickThroughGuard()

  if (!sheet) {
    onClose()
    return
  }

  const backdrop = findBackdrop(sheet)
  sheet.style.animation = 'none'
  sheet.style.transition = SHEET_TRANSITION
  if (backdrop) {
    backdrop.style.transition = BACKDROP_TRANSITION
    backdrop.style.pointerEvents = 'none'
  }

  void sheet.offsetHeight
  sheet.style.transform = 'translateY(100%)'
  if (backdrop) {
    backdrop.style.opacity = '0'
  }

  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    sheet.removeEventListener('transitionend', onTransitionEnd)
    window.clearTimeout(fallbackTimer)
    onClose()
  }

  function onTransitionEnd(event: TransitionEvent) {
    if (event.target !== sheet || event.propertyName !== 'transform') return
    finish()
  }

  sheet.addEventListener('transitionend', onTransitionEnd)
  const fallbackTimer = window.setTimeout(finish, SHEET_MS + 80)
}

export function useModalOverlay(
  onClose: () => void,
  sheetRef?: RefObject<HTMLElement | null>,
  options?: { swipeToClose?: boolean },
): () => void {
  const swipeToClose = options?.swipeToClose !== false && sheetRef != null
  const closingRef = useRef(false)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useBodyScrollLock(true)

  useEffect(() => {
    document.body.classList.add('lotos-sheet-open')
    return () => {
      document.body.classList.remove('lotos-sheet-open')
    }
  }, [])

  const requestClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    animateSheetClose(sheetRef?.current, () => {
      onCloseRef.current()
    })
  }, [sheetRef])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        requestClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [requestClose])

  useEffect(() => {
    if (!swipeToClose || !sheetRef) {
      return
    }

    const sheet = sheetRef.current
    if (!sheet) {
      return
    }

    let startY = 0
    let tracking = false
    let pullDistance = 0

    function clearInlineMotion() {
      sheet!.style.transition = ''
      sheet!.style.transform = ''
      sheet!.style.animation = ''
    }

    function isHandleTarget(target: EventTarget | null): boolean {
      if (!(target instanceof Element)) {
        return false
      }
      return Boolean(target.closest('[data-sheet-handle]'))
    }

    function onTouchStart(event: TouchEvent) {
      // Свайп закрытия — ТОЛЬКО с хэндла. Тап/жест по телу sheet не закрывает.
      if (!isHandleTarget(event.target)) {
        tracking = false
        return
      }
      if (closingRef.current) {
        tracking = false
        return
      }
      tracking = true
      pullDistance = 0
      startY = event.touches[0]?.clientY ?? 0
      sheet!.style.animation = 'none'
      sheet!.style.transition = 'none'
    }

    function onTouchMove(event: TouchEvent) {
      if (!tracking) {
        return
      }
      const currentY = event.touches[0]?.clientY ?? 0
      const deltaY = Math.max(0, currentY - startY)
      pullDistance = Math.max(pullDistance, deltaY)
      if (deltaY > 0) {
        event.preventDefault()
      }
      sheet!.style.transform = `translateY(${deltaY}px)`
    }

    function onTouchEnd() {
      if (!tracking) {
        return
      }
      tracking = false

      if (pullDistance >= SWIPE_CLOSE_THRESHOLD_PX) {
        requestClose()
        return
      }

      if (pullDistance > 0) {
        sheet!.style.transition = SHEET_TRANSITION
        sheet!.style.transform = 'translateY(0)'
        return
      }

      clearInlineMotion()
    }

    sheet.addEventListener('touchstart', onTouchStart, { passive: true })
    sheet.addEventListener('touchmove', onTouchMove, { passive: false })
    sheet.addEventListener('touchend', onTouchEnd)
    sheet.addEventListener('touchcancel', onTouchEnd)

    return () => {
      sheet.removeEventListener('touchstart', onTouchStart)
      sheet.removeEventListener('touchmove', onTouchMove)
      sheet.removeEventListener('touchend', onTouchEnd)
      sheet.removeEventListener('touchcancel', onTouchEnd)
      clearInlineMotion()
    }
  }, [requestClose, sheetRef, swipeToClose])

  return requestClose
}
