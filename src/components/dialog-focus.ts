import type { KeyboardEvent } from "react";

export function openModal(dialog: HTMLDialogElement) {
  dialog.inert = false;
  dialog.removeAttribute("aria-hidden");
  dialog.showModal();
}

export function closeModal(dialog: HTMLDialogElement | null) {
  if (!dialog?.open) return;
  dialog.close();
  if (!dialog.open) {
    dialog.inert = true;
    dialog.setAttribute("aria-hidden", "true");
  }
}

export function wrapDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const dialog = event.currentTarget;
  const controls = [...dialog.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")]
    .filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[inert]") && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible");
  const first = controls[0];
  const last = controls.at(-1);
  const active = dialog.ownerDocument.activeElement;

  if (!controls.some((control) => control === active) || active === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}
