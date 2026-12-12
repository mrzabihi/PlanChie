import "../magazine.css";

/**
 * Magazine public surface — nested inside the marketing layout, so it shares
 * the landing chrome (header/footer). Guests read freely (non-negotiable #4).
 */
export default function MagazineLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}