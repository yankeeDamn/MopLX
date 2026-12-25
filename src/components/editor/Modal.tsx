"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  // Render outside the article body so its typography doesn't leak into dialogs.
  return createPortal(
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title}
      className="m-auto w-[min(56rem,94vw)] max-h-[90vh] rounded-2xl bg-white p-6 text-stone-900 backdrop:bg-black/50">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" onClick={onClose} className="rounded px-2 py-1 text-stone-500 hover:bg-stone-100" aria-label="Close">✕</button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}
