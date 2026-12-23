/** "Organica" with a scale dial for its O. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'baseline', fontStretch: '75%', fontWeight: 800, lineHeight: 1, letterSpacing: '-.01em' }}>
      <svg viewBox="0 0 64 64" aria-hidden="true" style={{ height: '.71em', width: '.71em', marginRight: '.04em', transform: 'translateY(.015em)' }}>
        <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeWidth="13" />
        <path d="M28.500 35 45 18 35.500 39.500z" fill="var(--tomato)" />
      </svg>
      <span aria-hidden="true">rganica</span>
      <span className="visually-hidden">Organica</span>
    </span>
  );
}
