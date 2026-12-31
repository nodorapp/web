// The real brand mark (ui/favicon.svg's monogram, minus its white
// background square) traced out as a component instead of an <img>, so
// it can take `currentColor` and sit on the same colored chip the
// sidebar/header used to fill with a plain text "N".
export function NodoraMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1025 1025" fill="currentColor" className={className} aria-hidden="true">
      <rect x="364.981" y="153.719" width="47.408" height="711.111" />
      <rect x="620.707" y="153.719" width="47.408" height="711.111" />
      <path d="M270.764 221.737 L226.37 223.135 C225.412 223.165 224.844 224.22 225.347 225.036 L619.523 864.671 C619.878 865.246 620.625 865.434 621.209 865.096 L654.573 845.799 C655.181 845.447 655.379 844.663 655.01 844.065 L271.865 222.329 C271.63 221.949 271.21 221.723 270.764 221.737 Z" />
    </svg>
  );
}
