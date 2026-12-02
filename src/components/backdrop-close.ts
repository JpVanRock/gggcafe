// Closing a pop-up (<dialog>) by tapping the dark backdrop around it (user, 2026-12-02: "when as a coach adding an
// event and add the end time it closes the window without saving"). A click counts only when the press both starts
// and ends on the backdrop, outside the panel. A press that starts inside and lets go outside (picking a time in the
// browser's time picker, selecting text, a small drag) used to land on the backdrop and close the pop-up.
import { useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";

function onBackdrop(dialog: HTMLDialogElement | null, e: { target: EventTarget; clientX: number; clientY: number }) {
  if (!dialog || e.target !== dialog) return false;
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/** Spread on the <dialog>: `<dialog ref={ref} {...useBackdropClose(ref, close)}>`. */
export function useBackdropClose(dialog: RefObject<HTMLDialogElement | null>, close: () => void) {
  const pressed = useRef(false);
  return {
    onPointerDown: (e: PointerEvent<HTMLDialogElement>) => {
      pressed.current = onBackdrop(dialog.current, e);
    },
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      const yes = pressed.current && onBackdrop(dialog.current, e);
      pressed.current = false;
      if (yes) close();
    },
  };
}
