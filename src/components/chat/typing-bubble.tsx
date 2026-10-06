/**
 * WhatsApp-style "typing..." bubble: three dots bouncing in turn, in an incoming
 * bubble, with "Ama is typing..." underneath. Announced politely to screen
 * readers; the dots hold still for people who prefer reduced motion.
 */
export function TypingBubble({ name }: { name: string }) {
  return (
    <li className="flex flex-col items-start gap-1" aria-live="polite">
      {/* Same look as an incoming message bubble. */}
      <span className="flex items-center gap-1 rounded-card rounded-bl-md border border-border-card bg-surface px-4 py-3.5" aria-hidden>
        {[0, 160, 320].map((delay) => (
          <span
            key={delay}
            className="size-1.5 animate-bounce rounded-full bg-secondary-text motion-reduce:animate-none"
            style={{ animationDelay: `${delay}ms`, animationDuration: "1s" }}
          />
        ))}
      </span>
      <span className="pl-1 text-caption text-muted">{name} is typing…</span>
    </li>
  );
}
