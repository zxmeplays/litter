import { useEffect } from "react";
import { PostComposer } from "./PostComposer";

/** The full composer, over whatever page you are on. */
export function NewPostModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[5vh] px-4 animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="New post"
    >
      <button
        type="button"
        className="absolute inset-0"
        style={{ background: "rgba(91,112,131,0.4)" }}
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-[600px] min-h-[260px] max-h-[88vh] overflow-y-auto rounded-2xl overscroll-contain-y"
        style={{ background: "var(--color-bg)" }}
      >
        <div className="px-2 pt-2">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <PostComposer autoFocus bordered={false} onPosted={onClose} />
      </div>
    </div>
  );
}
