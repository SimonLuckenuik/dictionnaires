/** The logo without its background; same shapes as public/icon.svg. Decorative: the title is next to it. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="82 120 348 290" className={className}>
      <path className="fill-accent" d="M246 172C208 140 156 130 90 136V334c24-2 46-2 66 0L132 402l84-52c12 4 22 9 30 16Z" />
      <path fill="#ffd65c" stroke="var(--accent)" strokeWidth="8" d="M266 172C304 140 356 130 422 136V334c-24-2-46-2-66 0l24 68-84-52c-12 4-22 9-30 16Z" />
      <path fill="none" strokeWidth="24" strokeLinecap="round" stroke="var(--on-accent)" d="M132 204h70M132 266h40" />
      <path fill="none" strokeWidth="24" strokeLinecap="round" stroke="#14213d" d="M380 204h-70M380 266h-40" />
    </svg>
  );
}
