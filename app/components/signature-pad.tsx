import { useEffect, useRef, useState } from "react";

type Props = {
  value?: string | undefined;
  onChange: (dataUrl: string) => void;
  label?: string | undefined;
};

/** Canvas-based on-the-spot signature pad with clear & preview support. */
export function SignaturePad({ value, onChange, label = "Authorised Signature (Draw below)" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#16304f";
  }, []);

  const pointOf = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = pointOf(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointOf(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL("image/png"));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    onChange("");
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-[#5b6675]">
        <span>{label}</span>
        <button type="button" onClick={clear} className="border border-[#9aa6b5] bg-white px-2 py-0.5 text-[11px] text-[#1a2433] hover:bg-[#fff3c4]">
          Clear Signature
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={340}
        height={84}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        className="w-full max-w-[340px] cursor-crosshair touch-none border border-[#9aa6b5] bg-white"
      />
      {value && <div className="text-[10px] text-green-700">Signature captured and will appear on the invoice.</div>}
    </div>
  );
}
