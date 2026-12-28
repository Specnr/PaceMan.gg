import { useRef } from "react";

export function useModalTransition<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);

  async function dismiss(afterClose?: () => void) {
    const layer = ref.current;
    if (!layer || layer.dataset.closing) return;

    layer.dataset.closing = "true";
    layer.inert = true;
    // Wait for the actual exit, including a reversed entrance. With reduced
    // motion there are no transitions to wait for.
    await Promise.allSettled(layer.getAnimations().map((animation) => animation.finished));
    if (ref.current !== layer) return;
    onClose();
    afterClose?.();
  }

  return { ref, dismiss };
}
