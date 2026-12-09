import Link from "next/link";
import { Container } from "@/components/site/ui";

/** Shown for addresses that don't exist. */
export default function NotFound() {
  return (
    <section className="bg-light pb-24 pt-[calc(var(--header-h)+5rem)]">
      <Container className="text-center">
        <p className="font-display text-7xl font-bold text-brand">404</p>
        <h1 className="mt-4 font-display text-3xl font-bold text-navy">Page not found</h1>
        <Link href="/" className="mt-8 inline-flex rounded-full bg-cta px-7 py-3 font-semibold text-white hover:bg-cta-hover">Home</Link>
      </Container>
    </section>
  );
}
