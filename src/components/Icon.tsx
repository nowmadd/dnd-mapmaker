const PATHS: Record<string, string> = {
  select: 'M5 3l14 8-6 1.5L10 19z',
  pan: 'M8 13V5.5a1.5 1.5 0 013 0V11m0-1V4.5a1.5 1.5 0 013 0V11m0-5.5a1.5 1.5 0 013 0V13m0-4.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-2a6 6 0 01-5-2.7L4.4 14a1.6 1.6 0 012.6-1.8L8 13',
  room: 'M4 4h16v16H4z',
  brush: 'M14 4l6 6-8 8H6v-6zM4 20h4',
  erase: 'M16 3l5 5-11 11H5l-2-2zM9 9l6 6M13 21h8',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  rotate: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7',
  flip: 'M12 3v18M8 7L3 12l5 5zM16 7l5 5-5 5z',
  front: 'M8 8h12v12H8zM4 4h10v2M4 4v10h2',
  back: 'M4 4h12v12H4zM10 20h10V10',
  duplicate: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
};

export default function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
