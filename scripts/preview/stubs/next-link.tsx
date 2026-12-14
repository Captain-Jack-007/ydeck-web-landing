/** Stand-in for next/link in the static preview: links change the hash, so the page never reloads. */
import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { hashFor, navigate } from "./next-navigation";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname?: string }; prefetch?: boolean; replace?: boolean; scroll?: boolean };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, replace, scroll: _s, onClick, ...rest }, ref) {
  const path = typeof href === "string" ? href : href.pathname ?? "/";
  const internal = path.startsWith("/");
  return (
    <a
      ref={ref}
      href={internal ? `#${hashFor(path)}` : path}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || !internal || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        navigate(path, replace);
      }}
      {...rest}
    />
  );
});
export default Link;
