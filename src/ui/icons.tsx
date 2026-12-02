/** 34 px icons drawn from squares, lines and circles. Decorative: the button text names the control. */
const PATHS = {
  example: 'M5 5h24v24H5zM11 23l6-8 6 8M12 11a2 2 0 1 0 0.01 0z',
  angular: 'M6 26L11 8h12l5 18z',
  rounded: 'M17 6a11 11 0 1 0 0.01 0z',
  build: 'M6 6h22v22H6zM12 17h10M17 12v10',
  cancel: 'M7 7l20 20M27 7L7 27',
  download: 'M17 5v17M10 15l7 7 7-7M6 29h22',
  compare: 'M4 8h11v18H4zM19 8h11v18H19z',
  open: 'M4 9h10l3 4h13v15H4zM4 13h26',
  clear: 'M9 9l16 16M25 9L9 25',
  swap: 'M6 12h22M22 6l6 6-6 6M28 24H6M12 18l-6 6 6 6',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
