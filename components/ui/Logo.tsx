import Image from "next/image";

/**
 * The YDeck Workspace Grid lockup.
 *
 * Both parts are the supplied vector assets, never redrawn:
 *  - the symbol is a 5x5 tile grid with seven lit tiles forming a Y
 *  - the wordmark is drawn as vector strokes, so it needs no font and stays
 *    correct even before Figtree loads
 *
 * Per the brand kit README the full 25-tile grid is only legible at 48px and
 * above; below that the approved Y-only variant is substituted automatically,
 * so callers never have to think about it. Clear space (one tile + gutter) is
 * applied as the gap between symbol and wordmark.
 */

const WORDMARK_RATIO = 538 / 180;

export function Logo({
  size = 28,
  variant = "lockup",
  invert = false,
  className,
}: {
  /** Rendered square size of the symbol, in CSS pixels. */
  size?: number;
  /** `lockup` = symbol + wordmark, `symbol` = mark only. */
  variant?: "lockup" | "symbol";
  /** Use the reversed set on dark surfaces. */
  invert?: boolean;
  className?: string;
}) {
  const fullGrid = size >= 48;
  const symbol = fullGrid
    ? invert
      ? "/brand/ydeck-symbol-white.svg"
      : "/brand/ydeck-symbol.svg"
    : invert
      ? "/brand/ydeck-symbol-y-only-white.svg"
      : "/brand/ydeck-symbol-y-only-blue.svg";

  // The wordmark sits optically a little below the symbol's cap height.
  const wordHeight = Math.round(size * 0.52);
  const wordWidth = Math.round(wordHeight * WORDMARK_RATIO);

  return (
    <span className={["yd-logo", className].filter(Boolean).join(" ")} aria-label="YDeck" role="img">
      <Image
        src={symbol}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size, display: "block", flex: "none" }}
        priority
      />
      {variant === "lockup" ? (
        <Image
          src={invert ? "/brand/ydeck-wordmark-white.svg" : "/brand/ydeck-wordmark-ink.svg"}
          alt=""
          width={wordWidth}
          height={wordHeight}
          style={{ width: wordWidth, height: wordHeight, display: "block", flex: "none" }}
          priority
        />
      ) : null}
    </span>
  );
}
