/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { ReactNode } from '#jsx';

/** The icons of the table that Najimu does not have. */
const drawn = (inside: ReactNode) => (
  <svg
    width="1em"
    height="1em"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.4}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {inside}
  </svg>
);
/** A percent sign, for how numbers are seen. */
export const NumberLookIcon = () =>
  drawn(
    <>
      <path d="M12.5 3.5l-9 9" />
      <circle cx="4.6" cy="4.6" r="1.9" />
      <circle cx="11.4" cy="11.4" r="1.9" />
    </>,
  );
/** Cells with a color and lines. */
export const CellLookIcon = () =>
  drawn(
    <>
      <path d="M2.5 2.5h11v11h-11z M2.5 8h11 M8 2.5v11" />
      <path d="M8.7 8.7h4.1v4.1h-4.1z" fill="currentColor" />
    </>,
  );
/** A color to choose. */
export function SwatchIcon({ color }: { color: string }) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill={color} stroke="currentColor" />
    </svg>
  );
}
