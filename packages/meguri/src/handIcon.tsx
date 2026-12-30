/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
/** What the icons of Najimu do not have. */
const FORMS = {
  freehand:
    'M1.8 10.5C3 6 5.6 2.8 7 3.7c1.7 1.1-3 7.2-1.2 8.3 1.6 1 3.4-5 5-4.3 1.3.6-1 3.7.2 4.5.9.6 2-.4 3.2-1.7',
  eraser:
    'M6 13.5 2.6 10.1a1.2 1.2 0 0 1 0-1.7l5.8-5.8a1.2 1.2 0 0 1 1.7 0l3.3 3.3a1.2 1.2 0 0 1 0 1.7L7.5 13.5zM5.6 5.4l5 5M6 13.5h8',
  bucket:
    'M6.6 2.4 12.8 8.6 7.9 13.5a1.4 1.4 0 0 1-2 0L1.9 9.5a1.4 1.4 0 0 1 0-2L7 2.4M2 8.6h10.8M14.2 10.8s-1 1.3-1 2a1 1 0 0 0 2 0c0-.7-1-2-1-2zM5.2 1l2.4 2.4',
  lasso:
    'M4.6 10.2C2.9 9.4 1.8 8.2 1.8 6.8c0-2.4 2.8-4.3 6.2-4.3s6.2 1.9 6.2 4.3-2.8 4.3-6.2 4.3c-.5 0-1 0-1.5-.1M6.5 11a1.4 1.4 0 1 1-2.6-.9 1.4 1.4 0 0 1 2.6.9zm-1 1.3c.2 1-.2 1.7-1.2 2.2',
  frame: 'M4.5 1.5v13M11.5 1.5v13M1.5 4.5h13M1.5 11.5h13',
} as const;

/** The tools that a hand draws with. */
export function HandIcon({ of }: { of: keyof typeof FORMS }) {
  return (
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
      <path d={FORMS[of]} />
    </svg>
  );
}
export function FreehandIcon() {
  return <HandIcon of="freehand" />;
}
