/**
 * Переносит фокус, когда элемент перестаёт быть `inert`. Пока открытый диалог
 * не исчез, остальная страница `inert`, и `focus()` молча не срабатывает.
 */
export function focusWhenReachable(element: Element & HTMLOrSVGElement) {
  requestAnimationFrame(() => {
    if (element.closest('[inert]')) focusWhenReachable(element);
    else element.focus();
  });
}
