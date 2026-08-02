/**
 * Transport keys for the scan: stop, resume, start over.
 *
 * Icon-only, so each one carries an aria-label and a title - the label is the
 * only accessible name a screen reader or a hover has to go on.
 */

const StopGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect
      x="5.5"
      y="5.5"
      width="13"
      height="13"
      rx="3.5"
      fill="currentColor"
    />
  </svg>
);

const PlayGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    {/* Slightly rounded tip so it sits with the squircle keys rather than
        looking like a sharp arrowhead dropped on top of them. */}
    <path
      d="M8 5.6a1 1 0 0 1 1.53-.85l9 6.4a1 1 0 0 1 0 1.7l-9 6.4A1 1 0 0 1 8 18.4z"
      fill="currentColor"
    />
  </svg>
);

const ResetGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M19 12a7 7 0 1 1-2.05-4.95"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M19 4v4.2h-4.2"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GLYPHS = {
  stop: StopGlyph,
  resume: PlayGlyph,
  reset: ResetGlyph,
};

const ControlButton = ({ kind, label, onClick }) => {
  const Glyph = GLYPHS[kind];
  return (
    <button
      type="button"
      className={`ctrl ctrl--${kind}`}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Glyph />
    </button>
  );
};

export default ControlButton;
