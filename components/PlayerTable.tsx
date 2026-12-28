"use client";

import { memo, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MessageSpinner } from "./MessageSpinner";

const LoadingMessage = memo(MessageSpinner);
const HEAD_WAIT_MS = 1200;

export default function PlayerTable({ children }: { children?: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const hasRows = !!children;

  useLayoutEffect(() => {
    if (!hasRows) {
      setReady(false);
      return;
    }
    if (ready || !content.current) return;

    // Mount rows behind the spinner so profile requests and image decoding
    // can run. Only the first screen of this scrollable table gates reveal.
    const root = content.current;
    const check = () => {
      const bottom = root.getBoundingClientRect().bottom;
      const pending = root.querySelectorAll("[data-head-pending]");
      for (const head of Array.from(pending)) {
        const rect = head.getBoundingClientRect();
        if (rect.height && rect.top < bottom) return;
      }
      setReady(true);
    };

    const observer = new MutationObserver(check);
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributeFilter: ["data-head-pending"],
    });
    const timeout = setTimeout(() => setReady(true), HEAD_WAIT_MS);
    check();
    return () => {
      observer.disconnect();
      clearTimeout(timeout);
    };
  }, [hasRows, ready]);

  const loading = !hasRows || !ready;
  return (
    <div className="relative w-full" aria-busy={loading}>
      {loading && (
        <div className="flex flex-col items-center justify-center py-16">
          <LoadingMessage />
        </div>
      )}
      <div
        ref={content}
        inert={loading}
        className={loading ? "absolute inset-x-0 top-0 opacity-0" : undefined}
      >
        {children}
      </div>
    </div>
  );
}
