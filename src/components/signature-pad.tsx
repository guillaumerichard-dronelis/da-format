"use client";

import { useActionState, useEffect, useRef, useState } from "react";

type State = { error?: string; ok?: boolean };

/** Zone de signature au doigt, au stylet ou à la souris. Envoie un PNG (data URL). */
export function SignaturePad({ action, label = "Signer" }: { action: (s: State, f: FormData) => Promise<State>; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  const [dataUrl, setDataUrl] = useState("");
  const [state, formAction, pending] = useActionState(action, {});

  useEffect(() => {
    const c = canvas.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const start = (e: React.PointerEvent) => {
    drawing.current = true;
    canvas.current!.setPointerCapture(e.pointerId);
    const ctx = canvas.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = canvas.current!.getContext("2d")!;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setEmpty(false);
  };
  const end = () => {
    drawing.current = false;
    if (!empty) setDataUrl(canvas.current!.toDataURL("image/png"));
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
    setDataUrl("");
  };

  if (state.ok) return <p className="rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-700">Signature enregistrée. Merci !</p>;

  return (
    <form action={formAction} className="space-y-2">
      <canvas
        ref={canvas}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="h-40 w-full touch-none rounded-md border-2 border-dashed border-slate-300 bg-white"
        aria-label="Zone de signature"
      />
      <input type="hidden" name="signature" value={dataUrl} />
      <div className="flex gap-2">
        <button type="button" onClick={clear} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Effacer</button>
        <button disabled={empty || pending} className="rounded-md bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{label}</button>
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
