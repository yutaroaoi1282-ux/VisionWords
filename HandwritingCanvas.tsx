import React, { useRef, useState, useEffect } from "react";
import { Trash2, Edit3, Eraser, Circle, Save, Check } from "lucide-react";
import { sfx } from "./SoundUtility";

interface HandwritingCanvasProps {
  placeholder?: string;
  initialDrawing?: string;
  onSave?: (dataUrl: string | undefined) => void;
}

export default function HandwritingCanvas({ 
  placeholder = "ここにスペルや文字を書いて練習", 
  initialDrawing,
  onSave 
}: HandwritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState("#00d2ff"); // electric blue default
  const [lineWidth, setLineWidth] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const [isSavedIndicator, setIsSavedIndicator] = useState(false);

  // Resize canvas according to container
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        
        // Save current contents of the canvas
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext("2d");
        if (tempCtx && canvas.width > 0 && canvas.height > 0) {
          try {
            tempCtx.drawImage(canvas, 0, 0);
          } catch (e) {}
        }
        
        canvas.width = width;
        canvas.height = height || 160;

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          
          // Re-draw saved content
          if (tempCanvas.width > 0 && tempCanvas.height > 0) {
            try {
              ctx.drawImage(tempCanvas, 0, 0);
            } catch (e) {}
          }
        }
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Load initial drawing on canvas mount or when initialDrawing changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (initialDrawing) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      };
      img.src = initialDrawing;
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [initialDrawing]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    
    if ("touches" in e) {
      if (e.touches.length === 0) return null;
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    sfx.playClick();
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    
    // Draw dot
    ctx.arc(coords.x, coords.y, (isEraser ? 15 : lineWidth) / 2, 0, 2 * Math.PI);
    ctx.fillStyle = isEraser ? "#ffffff" : color;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();

    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineWidth = isEraser ? 24 : lineWidth;
    ctx.strokeStyle = isEraser ? "#ffffff" : color;
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const triggerSave = () => {
    const canvas = canvasRef.current;
    if (canvas && onSave) {
      // Check if blank
      const ctx = canvas.getContext("2d");
      if (ctx) {
        try {
          const blank = isCanvasBlank(canvas);
          if (blank) {
            onSave(undefined);
          } else {
            const dataUrl = canvas.toDataURL("image/png");
            onSave(dataUrl);
            
            // Show save indicators
            setIsSavedIndicator(true);
            setTimeout(() => setIsSavedIndicator(false), 800);
          }
        } catch (e) {
          // fallback save
          const dataUrl = canvas.toDataURL("image/png");
          onSave(dataUrl);
        }
      }
    }
  };

  const isCanvasBlank = (canvas: HTMLCanvasElement): boolean => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return true;
    const buffer = new Uint32Array(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
    );
    return !buffer.some(color => color !== 0);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    triggerSave();
  };

  const clearCanvas = () => {
    sfx.playClick();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (onSave) {
      onSave(undefined);
    }
  };

  return (
    <div className="flex flex-col w-full h-full bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" id="ink-drawing-pad">
      {/* Drawer Control Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-100">
        <div className="flex items-center gap-1">
          <Edit3 className="w-4 h-4 text-sky-500" />
          <span className="text-xs font-semibold text-slate-500 font-sans">
            ペン書き取り欄 (自動保存)
          </span>
          {isSavedIndicator && (
            <span className="text-[10px] font-sans text-emerald-500 flex items-center gap-0.5 ml-2 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
              <Check className="w-3 h-3" /> 保存
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          {/* Colors */}
          <div className="flex items-center gap-1.5 mr-3">
            {[
              { label: "blue", hex: "#00d2ff" },
              { label: "red", hex: "#f43f5e" },
              { label: "charcoal", hex: "#334155" },
            ].map((brush) => (
              <button
                key={brush.hex}
                onClick={() => {
                  setColor(brush.hex);
                  setIsEraser(false);
                  sfx.playClick();
                }}
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                  color === brush.hex && !isEraser ? "ring-2 ring-offset-1 ring-sky-500 scale-110" : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: brush.hex }}
                title={`${brush.label} ink`}
                id={`ink-color-${brush.label}`}
              />
            ))}
          </div>

          {/* Eraser */}
          <button
            onClick={() => {
              setIsEraser(!isEraser);
              sfx.playClick();
            }}
            className={`p-1.5 rounded-lg transition-all ${
              isEraser ? "bg-sky-100 text-sky-600 scale-105" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            }`}
            title="消しゴム (Eraser)"
            id="ink-eraser-btn"
          >
            <Eraser className="w-4 h-4" />
          </button>

          {/* Stroke weights */}
          <div className="flex items-center gap-1 mr-2 bg-slate-100 p-0.5 rounded-lg">
            {[2, 4, 8].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setLineWidth(size);
                  setIsEraser(false);
                  sfx.playClick();
                }}
                className={`p-1 rounded transition-all flex items-center justify-center ${
                  lineWidth === size && !isEraser ? "bg-white text-sky-500 shadow-sm" : "text-slate-400 hover:text-slate-600"
                }`}
                title={`Brush size ${size}`}
                id={`ink-weight-${size}`}
              >
                <Circle className="fill-current" style={{ width: size + 3, height: size + 3 }} />
              </button>
            ))}
          </div>

          {/* Manual Save Force */}
          <button
            onClick={triggerSave}
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-sky-600 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 transition-all"
            title="手動保存"
          >
            <Save className="w-3.5 h-3.5" />
            <span>保存</span>
          </button>

          {/* Erase All */}
          <button
            onClick={clearCanvas}
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-rose-500 hover:text-rose-600 hover:bg-rose-50 bg-rose-50 border border-rose-100 rounded-lg transition-all"
            id="ink-clear-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Canvas Draw Stage */}
      <div 
        ref={containerRef} 
        className="relative flex-1 bg-white cursor-crosshair min-h-[140px]"
      >
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="absolute inset-0 w-full h-full touch-none"
        />
        {/* Transparent Placeholder Tip */}
        <div className="absolute bottom-3 left-3 right-3 pointer-events-none select-none flex items-center justify-center">
          <p className="text-xs font-sans text-slate-300 tracking-wide text-center">
            {placeholder}
          </p>
        </div>
      </div>
    </div>
  );
}
