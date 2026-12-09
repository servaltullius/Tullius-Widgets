import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { WidgetInteractionMode } from '../hooks/useWidgetEditSelection';
import { computeResizeScale } from '../utils/widgetSnap';
import { releaseKeyboardFocus } from '../utils/keyboardFocus';
import { wrapRoomStyle } from '../utils/widgetWrapRoom';

interface EditableWidgetItemProps {
  itemId: string;
  x: number;
  y: number;
  scale: number;
  locked: boolean;
  zIndex: number;
  minScale: number;
  maxScale: number;
  opacity: number;
  accentColor: string;
  transparentBg: boolean;
  /** 'bare' draws no card: the compact HUD renders text and icons straight on the scene. */
  surface?: 'card' | 'bare';
  /**
   * The item's y is its bottom edge and it grows upward from there (the effect list set to grow
   * up). Drawn by moving it up its own height and scaling about the bottom-left corner.
   */
  anchorBottom?: boolean;
  anchorRight?: boolean;
  editable: boolean;
  selected: boolean;
  onSelect: (itemId: string) => void;
  onInteractionStart: (itemId: string, mode: WidgetInteractionMode) => void;
  onInteractionEnd: () => void;
  onMove: (itemId: string, x: number, y: number) => void;
  onDragEnd: (itemId: string, x: number, y: number) => void;
  onResize: (itemId: string, scale: number) => void;
  onResizeEnd: (itemId: string, scale: number) => void;
  onElementRef?: (itemId: string, element: HTMLDivElement | null) => void;
  children: ReactNode;
}

const DRAG_START_DISTANCE = 3;
const RESIZE_HANDLE_SIZE = 16;

interface DragState {
  startClientX: number;
  startClientY: number;
  offsetX: number;
  offsetY: number;
  currentX: number;
  currentY: number;
  started: boolean;
}

interface ResizeState {
  // The corner that stays put while the item scales: top left, or bottom left when it grows up.
  originX: number;
  originY: number;
  originDistance: number;
  originScale: number;
  currentScale: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16) || 0;
  const g = parseInt(h.substring(2, 4), 16) || 0;
  const b = parseInt(h.substring(4, 6), 16) || 0;
  return `rgba(${r},${g},${b},${alpha})`;
}

export const EditableWidgetItem = memo(function EditableWidgetItem({
  itemId,
  x,
  y,
  scale,
  locked,
  zIndex,
  minScale,
  maxScale,
  opacity,
  accentColor,
  transparentBg,
  surface = 'card',
  anchorBottom = false,
  anchorRight = false,
  editable,
  selected,
  onSelect,
  onInteractionStart,
  onInteractionEnd,
  onMove,
  onDragEnd,
  onResize,
  onResizeEnd,
  onElementRef,
  children,
}: EditableWidgetItemProps) {
  const [pointerMode, setPointerMode] = useState<WidgetInteractionMode | null>(null);
  const [hovered, setHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<DragState>({
    startClientX: 0,
    startClientY: 0,
    offsetX: 0,
    offsetY: 0,
    currentX: x,
    currentY: y,
    started: false,
  });
  const resizeStateRef = useRef<ResizeState>({
    originX: 0,
    originY: 0,
    originDistance: 1,
    originScale: scale,
    currentScale: scale,
  });
  const callbacksRef = useRef({
    itemId,
    onSelect,
    onInteractionStart,
    onInteractionEnd,
    onMove,
    onDragEnd,
    onResize,
    onResizeEnd,
  });

  useEffect(() => {
    callbacksRef.current = {
      itemId,
      onSelect,
      onInteractionStart,
      onInteractionEnd,
      onMove,
      onDragEnd,
      onResize,
      onResizeEnd,
    };
  }, [itemId, onSelect, onInteractionStart, onInteractionEnd, onMove, onDragEnd, onResize, onResizeEnd]);

  // Registered before paint: the settings window measures the widgets in the same commit that
  // shows a HUD hidden until then, to pick the side it covers less.
  useLayoutEffect(() => {
    onElementRef?.(itemId, containerRef.current);
    return () => onElementRef?.(itemId, null);
  }, [itemId, onElementRef]);

  const activePointerMode = editable && selected ? pointerMode : null;
  // Deselecting mid-gesture removes the mouseup listener. End the gesture here so a
  // subsequent wheel selection cannot resume the drag or resize after release.
  if (pointerMode !== null && activePointerMode === null) setPointerMode(null);

  const handleMouseDown = useCallback((event: React.MouseEvent) => {
    if (!editable) {
      return;
    }

    event.preventDefault();
    releaseKeyboardFocus();
    callbacksRef.current.onSelect(itemId);
    if (locked) {
      return;
    }
    dragStateRef.current = {
      startClientX: event.clientX,
      startClientY: event.clientY,
      offsetX: event.clientX - x,
      offsetY: event.clientY - y,
      currentX: x,
      currentY: y,
      started: false,
    };
    setPointerMode('drag');
  }, [editable, itemId, locked, x, y]);

  const handleResizeMouseDown = useCallback((event: React.MouseEvent) => {
    if (!editable || !selected) {
      return;
    }

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    releaseKeyboardFocus();
    callbacksRef.current.onSelect(itemId);
    if (locked) {
      return;
    }
    callbacksRef.current.onInteractionStart(itemId, 'resize');
    const originX = anchorRight ? rect.right : rect.left;
    const originY = anchorBottom ? rect.bottom : rect.top;
    resizeStateRef.current = {
      originX,
      originY,
      originDistance: Math.max(1, Math.hypot(event.clientX - originX, event.clientY - originY)),
      originScale: scale,
      currentScale: scale,
    };
    setPointerMode('resize');
  }, [anchorBottom, anchorRight, editable, itemId, locked, scale, selected]);

  useEffect(() => {
    if (!activePointerMode) {
      return undefined;
    }

    let rafId: number | null = null;

    const handleMove = (event: MouseEvent) => {
      if (activePointerMode === 'drag') {
        dragStateRef.current.currentX = event.clientX - dragStateRef.current.offsetX;
        dragStateRef.current.currentY = event.clientY - dragStateRef.current.offsetY;

        if (!dragStateRef.current.started) {
          const distance = Math.hypot(
            event.clientX - dragStateRef.current.startClientX,
            event.clientY - dragStateRef.current.startClientY,
          );
          if (distance < DRAG_START_DISTANCE) {
            return;
          }

          dragStateRef.current.started = true;
          callbacksRef.current.onInteractionStart(callbacksRef.current.itemId, 'drag');
        }

        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
        rafId = requestAnimationFrame(() => {
          rafId = null;
          callbacksRef.current.onMove(
            callbacksRef.current.itemId,
            dragStateRef.current.currentX,
            dragStateRef.current.currentY,
          );
        });
        return;
      }

      const nextDistance = Math.max(
        1,
        Math.hypot(
          event.clientX - resizeStateRef.current.originX,
          event.clientY - resizeStateRef.current.originY,
        ),
      );
      const nextScale = computeResizeScale({
        originScale: resizeStateRef.current.originScale,
        originDistance: resizeStateRef.current.originDistance,
        nextDistance,
        minScale,
        maxScale,
      });
      resizeStateRef.current.currentScale = nextScale;
      callbacksRef.current.onResize(callbacksRef.current.itemId, nextScale);
    };

    const handleUp = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }

      if (activePointerMode === 'drag') {
        if (dragStateRef.current.started) {
          callbacksRef.current.onDragEnd(
            callbacksRef.current.itemId,
            dragStateRef.current.currentX,
            dragStateRef.current.currentY,
          );
          callbacksRef.current.onInteractionEnd();
        }
      } else {
        callbacksRef.current.onResizeEnd(
          callbacksRef.current.itemId,
          resizeStateRef.current.currentScale,
        );
        callbacksRef.current.onInteractionEnd();
      }

      setPointerMode(null);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [activePointerMode, maxScale, minScale]);

  const bare = surface === 'bare';
  const showBg = !bare && (!transparentBg || editable);
  const showSelectionFrame = editable && selected;
  const showHoverFrame = editable && hovered && !selected;
  const cursor = activePointerMode === 'drag'
    ? 'grabbing'
    : editable ? (locked ? 'not-allowed' : 'grab') : 'default';

  return (
    <div
      ref={containerRef}
      data-widget-item-id={itemId}
      data-widget-independent="true"
      data-widget-surface={bare ? 'bare' : showBg ? 'framed' : 'transparent'}
      className={bare ? 'tw-compact tw-compact-enter' : undefined}
      onMouseDown={handleMouseDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'fixed',
        left: `${x}px`,
        top: `${y}px`,
        ...wrapRoomStyle(x, scale, anchorRight),
        opacity: bare ? 1 : opacity / 100,
        ...(bare ? { '--c-surface-alpha': String(Math.round((opacity / 100) * 0.42 * 100) / 100) } : {}),
        transform: anchorRight ? `translate(-100%, ${anchorBottom ? '-100%' : '0'}) scale(${scale})` : anchorBottom ? `translateY(-100%) scale(${scale})` : `scale(${scale})`,
        transformOrigin: `${anchorBottom ? 'bottom' : 'top'} ${anchorRight ? 'right' : 'left'}`,
        background: showBg
          ? `linear-gradient(135deg, ${hexToRgba(accentColor, 0.045)} 0%, rgba(16,20,24,0.9) 34%, rgba(7,9,12,0.86) 100%)`
          : 'transparent',
        borderRadius: '2px 8px 2px 8px',
        padding: showBg ? '7px 9px' : '0',
        ...(bare ? {
          border: 'none',
          outline: showSelectionFrame
            ? `2px solid ${hexToRgba('#ffd700', 0.95)}`
            : showHoverFrame
              ? `1px solid ${hexToRgba('#ffd700', 0.55)}`
              : editable ? '1px dashed rgba(255, 215, 0, 0.35)' : 'none',
          outlineOffset: '4px',
        } : {}),
        border: bare ? 'none' : showSelectionFrame
          ? `2px solid ${hexToRgba('#ffd700', 0.95)}`
          : showHoverFrame
            ? `1px solid ${hexToRgba('#ffd700', 0.45)}`
            : editable
              ? '1px dashed rgba(255, 215, 0, 0.25)'
              : showBg ? '1px solid rgba(229, 234, 238, 0.18)' : 'none',
        boxShadow: bare ? 'none' : showSelectionFrame
          ? `0 0 0 2px ${hexToRgba('#ffd700', 0.22)}, inset 0 0 20px ${hexToRgba(accentColor, 0.1)}, 0 0 18px ${hexToRgba('#ffd700', 0.2)}`
          : showHoverFrame
            ? `0 0 0 1px ${hexToRgba('#ffd700', 0.14)}, inset 0 0 18px ${hexToRgba(accentColor, 0.08)}`
            : showBg
              ? '0 8px 22px rgba(0, 0, 0, 0.24), inset 0 1px rgba(255, 255, 255, 0.025)'
              : 'none',
        overflow: 'visible',
        userSelect: 'none',
        pointerEvents: editable ? 'auto' : 'none',
        cursor,
        zIndex,
      }}
    >
      {children}
      {showSelectionFrame && (
        // The handle sits on the corner across from the one that stays put (bottom-left for an
        // item anchored at its bottom edge), so dragging it toward that corner shrinks the item.
        <button
          type="button"
          aria-label={`Resize ${itemId}`}
          data-resize-handle={itemId}
          onMouseDown={handleResizeMouseDown}
          style={{
            position: 'absolute',
            [anchorRight ? 'left' : 'right']: `${-Math.round(RESIZE_HANDLE_SIZE / 2)}px`,
            ...(anchorBottom
              ? { top: `${-Math.round(RESIZE_HANDLE_SIZE / 2)}px` }
              : { bottom: `${-Math.round(RESIZE_HANDLE_SIZE / 2)}px` }),
            width: `${RESIZE_HANDLE_SIZE}px`,
            height: `${RESIZE_HANDLE_SIZE}px`,
            borderRadius: '4px',
            border: `1px solid ${hexToRgba('#fff8dc', 0.95)}`,
            background: `linear-gradient(135deg, ${hexToRgba('#ffd700', 0.95)} 0%, ${hexToRgba('#ffb300', 0.9)} 100%)`,
            boxShadow: `0 0 10px ${hexToRgba('#ffd700', 0.35)}`,
            cursor: locked ? 'not-allowed' : anchorBottom !== anchorRight ? 'nesw-resize' : 'nwse-resize',
            opacity: locked ? 0.55 : 1,
          }}
        />
      )}
    </div>
  );
});
