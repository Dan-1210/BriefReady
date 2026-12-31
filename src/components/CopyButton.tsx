import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: 'secondary' | 'primary';
  className?: string;
  disabled?: boolean;
}

export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  variant = 'secondary',
  className = '',
  disabled = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (disabled || !text) return;
    setFailed(false);

    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.left = '-9999px';
        document.body.appendChild(helper);
        helper.select();
        success = document.execCommand('copy');
        document.body.removeChild(helper);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
    } else {
      setFailed(true);
    }

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setCopied(false);
      setFailed(false);
    }, 2200);
  }

  const baseStyles =
    'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed';
  const variantStyles =
    variant === 'primary'
      ? 'bg-blue-700 text-white hover:bg-blue-800'
      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      aria-live="polite"
      className={`${baseStyles} ${variantStyles} ${className}`}
    >
      {copied ? (
        <>
          <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : failed ? (
        <span>Copy failed</span>
      ) : (
        <>
          <Copy className="w-4 h-4" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
