import { useState } from 'react';
import { Logo } from '../components/ui/Logo';
import { useTheme } from '../context/ThemeContext';
import type { TenantLogo } from './organization';
import './tenant.css';

export interface BrandMarkProps {
  /** The organization's uploaded logos; null shows the Servexa wordmark. */
  logo: TenantLogo | null;
  /** Height in px. The width follows the image's own shape. */
  height: number;
  /**
   * The Servexa wordmark's height when there is no logo, when it differs:
   * a slot can give a company's mark more room without changing what a
   * tenant with no logo sees.
   */
  fallbackHeight?: number;
  /** Widest the mark may be, as a multiple of its height: a wide logo stops here. */
  maxAspect?: number;
  /** The organization's name, when no visible text beside the mark says it. */
  alt?: string;
  loading?: 'eager' | 'lazy';
  className?: string;
}

/**
 * The organization's mark where Servexa's wordmark would be, once inside the
 * system. In order: the dark variant in dark mode, then the single logo,
 * then the Servexa wordmark, so a tenant that uploaded nothing sees exactly
 * what it saw before.
 *
 * An unknown logo is never placed straight on a dark surface: without a
 * dark variant it sits on a light plate. Sized by height with the width
 * left to the image, and contained, so it never stretches.
 */
export function BrandMark({
  logo,
  height,
  fallbackHeight = height,
  maxAspect = 5,
  alt = '',
  loading = 'lazy',
  className = '',
}: BrandMarkProps) {
  const { resolvedTheme } = useTheme();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const dark = resolvedTheme === 'dark';

  const src = dark ? (logo?.darkUrl ?? logo?.url ?? null) : (logo?.url ?? null);
  const onPlate = dark && !logo?.darkUrl && Boolean(logo?.url);

  if (!src || failedSrc === src) {
    return <Logo height={fallbackHeight} loading={loading} className={className} />;
  }

  return (
    <span className={`sx-brand-mark${onPlate ? ' sx-brand-mark--plate' : ''} ${className}`.trim()}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        onError={() => setFailedSrc(src)}
        className="sx-brand-mark__img"
        style={{ blockSize: `${height}px`, maxInlineSize: `${height * maxAspect}px` }}
      />
    </span>
  );
}
