import Image from "next/image";

/**
 * The YDeck Workspace Grid lockup.
 *
 * The symbol is used as the supplied SVG, never redrawn. Per the brand kit
 * README, the full 25-tile grid is only legible at 48px and above; below that
 * the approved Y-only variant is used instead. `size` is the rendered square
 * size of the mark in CSS pixels.
 */
export function BrandLockup({
  size = 30,
  invert = false,
  wordmark = true,
}: {
  size?: number;
  invert?: boolean;
  wordmark?: boolean;
}) {
  const useFullGrid = size >= 48;
  const variant = useFullGrid
    ? invert
      ? "/brand/ydeck-symbol-white.svg"
      : "/brand/ydeck-symbol.svg"
    : invert
      ? "/brand/ydeck-symbol-y-only-white.svg"
      : "/brand/ydeck-symbol-y-only-blue.svg";

  return (
    <span className={`yd-brand${invert ? " yd-brand--invert" : ""}`}>
      <Image
        className="yd-brand__mark"
        src={variant}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        priority
      />
      {wordmark ? <span className="yd-brand__word">ydeck</span> : null}
    </span>
  );
}
