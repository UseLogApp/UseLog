// Короткое подтверждение действия: галочка по центру экрана (рисуется в CheckmarkOverlay).
// Вызывается из любого места приложения, без передачи состояния через компоненты.
export const CHECK_EVENT = 'uselog:check'

export function showCheck(): void {
  window.dispatchEvent(new Event(CHECK_EVENT))
}
