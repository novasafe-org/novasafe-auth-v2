import { LEGAL_URLS } from "@/config";

const LINKS = {
  privacy: { href: LEGAL_URLS.privacy, label: "Privacy" },
  terms: { href: LEGAL_URLS.terms, label: "Terms" },
  refunds: { href: LEGAL_URLS.refunds, label: "Refund policy" },
  status: { href: LEGAL_URLS.status, label: "Status" },
} as const;

type LegalLink = keyof typeof LINKS;

export function LegalLinks({
  links = ["privacy", "terms", "refunds"],
}: {
  links?: readonly LegalLink[];
}) {
  return (
    <>
      {links.map((key, index) => (
        <span key={key} className="contents">
          {index > 0 ? <span className="h-1 w-1 rounded-full bg-border" /> : null}
          <a className="hover:text-foreground transition" href={LINKS[key].href}>
            {LINKS[key].label}
          </a>
        </span>
      ))}
    </>
  );
}

export const CHECKOUT_LEGAL_LINKS: readonly LegalLink[] = ["terms", "privacy", "refunds"];
