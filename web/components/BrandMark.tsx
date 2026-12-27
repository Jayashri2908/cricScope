import type { CSSProperties } from "react";

/**
 * CricScope "Seam C" brand mark: a royal-blue C arc wrapping a stitched S seam
 * with a saffron ball. Rendered from the raster master in /public/brand; the
 * source artwork lives in public/brand/cricscope-logo-original.png.
 */
export function BrandMark({
  size = 36,
  radius = Math.round(size * 0.28),
  decorative = true,
  className,
  style,
}: {
  size?: number;
  radius?: number;
  /** Decorative marks (next to the wordmark) are hidden from screen readers. */
  decorative?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <img
      src="/brand/cricscope-mark.png"
      alt={decorative ? "" : "CricScope"}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      draggable={false}
      className={className ? `brand-mark ${className}` : "brand-mark"}
      style={{ width: size, height: size, borderRadius: radius, ...style }}
    />
  );
}
