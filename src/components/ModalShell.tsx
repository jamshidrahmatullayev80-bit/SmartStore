import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let openModalCount = 0;
let savedScrollY = 0;
let prevHtmlOverflow = '';
let prevHtmlOverscroll = '';
let prevBodyOverflow = '';
let prevBodyOverscroll = '';
let prevBodyPosition = '';
let prevBodyTop = '';
let prevBodyLeft = '';
let prevBodyRight = '';
let prevBodyWidth = '';

function lockBodyScroll(): void {
  if (typeof window === 'undefined') return;
  if (openModalCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    savedScrollY = window.scrollY || window.pageYOffset || 0;

    prevHtmlOverflow = html.style.overflow;
    prevHtmlOverscroll = html.style.overscrollBehavior;
    prevBodyOverflow = body.style.overflow;
    prevBodyOverscroll = body.style.overscrollBehavior;
    prevBodyPosition = body.style.position;
    prevBodyTop = body.style.top;
    prevBodyLeft = body.style.left;
    prevBodyRight = body.style.right;
    prevBodyWidth = body.style.width;

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    body.style.position = 'fixed';
    body.style.top = `-${savedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
  }
  openModalCount += 1;
}

function unlockBodyScroll(): void {
  if (typeof window === 'undefined') return;
  openModalCount = Math.max(0, openModalCount - 1);
  if (openModalCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    html.style.overflow = prevHtmlOverflow;
    html.style.overscrollBehavior = prevHtmlOverscroll;
    body.style.overflow = prevBodyOverflow;
    body.style.overscrollBehavior = prevBodyOverscroll;
    body.style.position = prevBodyPosition;
    body.style.top = prevBodyTop;
    body.style.left = prevBodyLeft;
    body.style.right = prevBodyRight;
    body.style.width = prevBodyWidth;

    window.scrollTo(0, savedScrollY);
  }
}

interface ModalShellProps {
  open: boolean;
  zIndexClass?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  zIndexClass = 'z-[80]',
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    ) {
      window.setTimeout(() => {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 220);
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center overflow-hidden overscroll-none bg-black/80 p-3 sm:p-4 backdrop-blur-sm`}
      onFocusCapture={handleFocusCapture}
    >
      <div
        className={`flex max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};
