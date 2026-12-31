import { memo, useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: 'secondary' | 'primary';
  size?: 'sm' | 'md';
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Synchronous, zero-reflow clipboard copy fallback for browsers/iframes
 * where navigator.clipboard.writeText is unavailable, restricted, or slow.
 */
function copyWithExecCommand(text: string): boolean {
  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.setAttribute('aria-hidden', 'true');
  helper.style.position = 'fixed';
  helper.style.top = '0';
  helper.style.left = '0';
  helper.style.width = '1px';
  helper.style.height = '1px';
  helper.style.padding = '0';
  helper.style.border = '0';
  helper.style.opacity = '0';
  helper.style.pointerEvents = 'none';
  helper.style.fontSize = '16px';

  document.body.appendChild(helper);
  try {
    helper.focus({ preventScroll: true });
    helper.select();
    helper.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(helper);
    previousFocus?.focus({ preventScroll: true });
  }
}

export const CopyButton = memo(function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  variant = 'secondary',
  size = 'md',
  ariaLabel,
  className = '',
  disabled = false,
}: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timeoutRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  function showStatus(next: 'copied' | 'failed') {
    if (!mountedRef.current) return;
    setStatus(next);
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      if (mountedRef.current) {
        setStatus('idle');
      }
    }, 2000);
  }

  function handleCopy() {
    if (disabled || !text) return;

    const canUseClipboardApi = Boolean(
      typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function' &&
        window.isSecureContext
    );

    const isEmbeddedFrame = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (canUseClipboardApi) {
      let settled = false;

      // Invoke the browser Clipboard API directly on the user gesture.
      try {
        navigator.clipboard.writeText(text).then(
          () => {
            if (settled) return;
            settled = true;
            showStatus('copied');
          },
          () => {
            if (settled) return;
            settled = true;
            const fallbackOk = copyWithExecCommand(text);
            showStatus(fallbackOk ? 'copied' : 'failed');
          }
        );
      } catch {
        if (!settled) {
          settled = true;
          const fallbackOk = copyWithExecCommand(text);
          showStatus(fallbackOk ? 'copied' : 'failed');
        }
        return;
      }

      // Inside embedded/sandboxed iframes (where Clipboard API permissions may
      // stall before rejecting), run the synchronous fallback immediately so
      // copy completes with zero perceived lag while keeping user activation.
      if (isEmbeddedFrame && !settled) {
        const instantOk = copyWithExecCommand(text);
        if (instantOk) {
          settled = true;
          showStatus('copied');
        }
      }
      return;
    }

    const ok = copyWithExecCommand(text);
    showStatus(ok ? 'copied' : 'failed');
  }

  const sizeStyles =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-xs gap-1.5 min-w-[78px]'
      : 'px-3.5 py-2 text-sm gap-1.5';

  const baseStyles =
    `inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-100 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${sizeStyles}`;

  const variantStyles =
    status === 'copied'
      ? 'bg-teal-50 text-teal-800 border border-teal-300'
      : status === 'failed'
        ? 'bg-red-50 text-red-800 border border-red-300'
        : variant === 'primary'
          ? 'btn-primary'
          : 'btn-secondary';

  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      aria-label={ariaLabel}
      aria-live="polite"
      className={`${baseStyles} ${variantStyles} ${className}`}
    >
      {status === 'copied' ? (
        <>
          <Check className={`${iconClass} text-teal-700`} aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : status === 'failed' ? (
        <span>Copy failed</span>
      ) : (
        <>
          <Copy className={iconClass} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
});
