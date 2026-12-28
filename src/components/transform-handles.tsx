'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowClockwise } from '@phosphor-icons/react';

type Props = {
  canvas: RefObject<HTMLCanvasElement | null>;
  layer: 'photo' | 'attire';
  x: number;
  y: number;
  scale: number;
  rotation: number;
  aspect: number;
  flipY?: boolean;
  onScale: (value: number) => void;
  onRotate: (value: number) => void;
};
export default function TransformHandles({
  canvas,
  layer,
  x,
  y,
  scale,
  rotation,
  aspect,
  flipY,
  onScale,
  onRotate,
}: Props) {
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 });
  const gesture = useRef<{
    mode: 'resize' | 'rotate';
    cx: number;
    cy: number;
    distance: number;
    angle: number;
    scale: number;
    rotation: number;
  } | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const measure = () =>
      setBox({
        left: element.offsetLeft,
        top: element.offsetTop,
        width: element.clientWidth,
        height: element.clientHeight,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.parentElement) observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, [canvas]);
  const height = layer === 'photo' ? box.height : box.width * aspect;
  const originY =
    layer === 'photo'
      ? box.height / 2
      : flipY
        ? height - (box.height * 250) / 1100
        : (box.height * 250) / 1100;
  const pivotX = box.left + box.width * (0.5 + x);
  const pivotY = box.top + box.height * ((layer === 'photo' ? 0.5 : 0.77) + y);
  function start(e: React.PointerEvent<HTMLButtonElement>, mode: 'resize' | 'rotate') {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = canvas.current!.getBoundingClientRect();
    const cx = rect.left + rect.width * (0.5 + x),
      cy = rect.top + rect.height * ((layer === 'photo' ? 0.5 : 0.77) + y);
    gesture.current = {
      mode,
      cx,
      cy,
      distance: Math.max(1, Math.hypot(e.clientX - cx, e.clientY - cy)),
      angle: Math.atan2(e.clientY - cy, e.clientX - cx),
      scale,
      rotation,
    };
  }
  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g) return;
    e.preventDefault();
    if (g.mode === 'resize')
      onScale(
        Math.max(
          0.25,
          Math.min(3, (g.scale * Math.hypot(e.clientX - g.cx, e.clientY - g.cy)) / g.distance),
        ),
      );
    else {
      let angle =
        g.rotation + ((Math.atan2(e.clientY - g.cy, e.clientX - g.cx) - g.angle) * 180) / Math.PI;
      angle = ((angle + 540) % 360) - 180;
      if (e.shiftKey) angle = Math.round(angle / 15) * 15;
      onRotate(angle);
    }
  }
  const events = {
    onPointerMove: move,
    onPointerUp: () => {
      gesture.current = null;
    },
    onPointerCancel: () => {
      gesture.current = null;
    },
  };
  if (!box.width) return null;
  return (
    <div
      className="transform-pivot"
      data-layer={layer}
      style={{ left: pivotX, top: pivotY, transform: `rotate(${rotation}deg) scale(${scale})` }}
    >
      <div
        className="transform-outline"
        style={{
          left: -box.width / 2,
          top: -originY,
          width: box.width,
          height,
          borderWidth: 1.5 / scale,
        }}
      >
        {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((corner) => (
          <button
            key={corner}
            className={`resize-handle ${corner}`}
            aria-label={`Resize ${layer} ${corner}`}
            title="Drag to resize proportionally"
            style={{ transform: `translate(-50%,-50%) scale(${1 / scale})` }}
            onPointerDown={(e) => start(e, 'resize')}
            {...events}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                e.preventDefault();
                onScale(Math.min(3, scale + 0.05));
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                e.preventDefault();
                onScale(Math.max(0.25, scale - 0.05));
              }
            }}
          />
        ))}
        <span className="rotation-stem" style={{ height: 24 / scale, top: -24 / scale }} />
        <button
          className="rotation-handle"
          aria-label={`Rotate ${layer}`}
          title="Drag to rotate; hold Shift to snap to 15°"
          style={{ top: -30 / scale, transform: `translate(-50%,-50%) scale(${1 / scale})` }}
          onPointerDown={(e) => start(e, 'rotate')}
          {...events}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onRotate(rotation + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 15 : 1));
            }
          }}
        >
          <ArrowClockwise size={15} />
        </button>
      </div>
    </div>
  );
}
