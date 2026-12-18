import { useEffect, useRef, type ReactNode } from 'react';

const CLOSE_TRANSITION_MS = 160;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface SidebarDrawerProps {
  open: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * 窄屏侧栏抽屉。
 *
 * 用原生 `<dialog>` + `showModal()`：
 * - 背景自动 inert，Tab 焦点被约束在对话框内（浏览器的模态语义）；
 * - `Escape` 的 `cancel` 被接住后走与按钮/遮罩相同的关闭路径；
 * - 关闭后焦点交还给打开它的按钮（浏览器记录 showModal 前的焦点）。
 *
 * 只负责容器与开合；导航内容仍是 `SidebarPanel`，两处不会漂移。
 * 关闭先把 `data-state` 置为 `closing`，等过渡结束再真正 `close()`；减少动态
 * 效果时跳过等待。StrictMode 下 effect 会重跑，`showModal()` 前因此检查 `open`。
 */
export function SidebarDrawer({ open, label, onClose, children }: SidebarDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | null>(null);

  /* 打开期间锁住文档滚动，并用 padding-right 补偿滚动条宽度。 */
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const body = document.body;
    const gap = window.innerWidth - root.clientWidth;
    const previousPadding = body.style.paddingRight;
    root.classList.add('sidebar-drawer-open');
    if (gap > 0) body.style.paddingRight = `${gap}px`;
    return () => {
      root.classList.remove('sidebar-drawer-open');
      body.style.paddingRight = previousPadding;
    };
  }, [open]);

  /*
   * 原生模态会把背景设为 inert，但 Chromium 在 Tab 越过最后一个可聚焦元素时会把焦点
   * 放到 document.body（仍在模态内之后才回到第一个元素）。这里在捕获阶段把首尾接起来，
   * 保证焦点始终留在抽屉里；其他位置仍交给浏览器的正常 Tab 顺序。
   */
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog?.open) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.getClientRects().length > 0);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && dialog.contains(active);
      if (!inside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      const focusTarget = () => {
        const target = dialog.querySelector<HTMLElement>('.nav-item.active')
          ?? dialog.querySelector<HTMLElement>('.nav-item');
        target?.focus();
      };
      if (dialog.open) {
        dialog.dataset.state = 'open';
        focusTarget();
        return;
      }
      dialog.dataset.state = 'opening';
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
      const frame = window.requestAnimationFrame(() => {
        dialog.dataset.state = 'open';
        focusTarget();
      });
      return () => window.cancelAnimationFrame(frame);
    }

    if (!dialog.open) {
      delete dialog.dataset.state;
      return;
    }
    if (prefersReducedMotion()) {
      dialog.close();
      delete dialog.dataset.state;
      return;
    }
    dialog.dataset.state = 'closing';
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      if (dialog.open) dialog.close();
      delete dialog.dataset.state;
    }, CLOSE_TRANSITION_MS);
  }, [open]);

  /* 卸载（例如视口跨回桌面）时关闭对话框并清理退出计时。 */
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="sidebar-drawer"
      className="sidebar-drawer"
      aria-label={label}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sidebar sidebar-drawer-panel">{children}</div>
    </dialog>
  );
}
