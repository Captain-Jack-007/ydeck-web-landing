import Image from "next/image";

/**
 * The YDeck Workspace Grid lockup.
 *
 * Both parts are the supplied vector assets, never redrawn or recoloured per
 * tile. Two things are handled here so callers never have to:
 *
 *  - size: the brand kit says the full 25-tile grid needs >=48px, so below
 *    that the approved Y-only variant is substituted automatically.
 *  - theme: dark mode is automatic (prefers-color-scheme), but the asset set
 *    is not. Both variants are rendered and CSS shows the right one, so the
 *    mark is correct in either theme without the caller passing a prop.
 *    `invert` forces the reversed set for a dark panel inside a light page.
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
  /** Force the reversed set, for a dark surface inside a light page. */
  invert?: boolean;
  className?: string;
}) {
  const fullGrid = size >= 48;
  const light = fullGrid ? "/brand/ydeck-symbol.svg" : "/brand/ydeck-symbol-y-only-blue.svg";
  const dark = fullGrid ? "/brand/ydeck-symbol-white.svg" : "/brand/ydeck-symbol-y-only-white.svg";

  const wordHeight = Math.round(size * 0.52);
  const wordWidth = Math.round(wordHeight * WORDMARK_RATIO);
  // display is deliberately NOT set inline: an inline style would beat the
  // stylesheet rules that pick the light or dark variant.
  const box = { width: size, height: size } as const;
  const word = { width: wordWidth, height: wordHeight } as const;

  return (
    <span
      className={["yd-logo", invert ? "yd-logo--invert" : null, className].filter(Boolean).join(" ")}
      aria-label="YDeck"
      role="img"
    >
      <span className="yd-logo__slot" style={{ width: size, height: size }}>
        <Image className="yd-logo__light" src={light} alt="" width={size} height={size} style={box} priority />
        <Image className="yd-logo__dark" src={dark} alt="" width={size} height={size} style={box} priority />
      </span>

      {variant === "lockup" ? (
        <span className="yd-logo__slot" style={{ width: wordWidth, height: wordHeight }}>
          <Image
            className="yd-logo__light"
            src="/brand/ydeck-wordmark-ink.svg"
            alt=""
            width={wordWidth}
            height={wordHeight}
            style={word}
            priority
          />
          <Image
            className="yd-logo__dark"
            src="/brand/ydeck-wordmark-white.svg"
            alt=""
            width={wordWidth}
            height={wordHeight}
            style={word}
            priority
          />
        </span>
      ) : null}
    </span>
  );
}
