import Link from "next/link";
import type { Inline, LegalBlock, LegalSection } from "@/lib/legal-content";
import {
  isEmailAddress,
  type LegalField,
  type LegalIdentity,
} from "@/lib/legal";

const LINK_CLASS =
  "font-semibold text-primary underline decoration-primary/40 underline-offset-2";

function FactValue({
  field,
  identity,
}: {
  field: LegalField;
  identity: LegalIdentity;
}) {
  const fact = identity.fields[field];
  if (fact.missing) {
    return (
      <strong className="mx-0.5 inline rounded-md bg-destructive/15 px-1.5 py-0.5 font-semibold text-destructive">
        {fact.value}
      </strong>
    );
  }
  if (
    (field === "contactEmail" || field === "dataProtectionContact") &&
    isEmailAddress(fact.value)
  ) {
    return (
      <a href={`mailto:${fact.value}`} className={LINK_CLASS}>
        {fact.value}
      </a>
    );
  }
  return <span className="whitespace-pre-line">{fact.value}</span>;
}

function RichText({
  parts,
  identity,
}: {
  parts: readonly Inline[];
  identity: LegalIdentity;
}) {
  return parts.map((part, index) => {
    if (typeof part === "string") {
      return <span key={index}>{part}</span>;
    }
    if ("fact" in part) {
      return <FactValue key={index} field={part.fact} identity={identity} />;
    }
    if (part.href.startsWith("/")) {
      return (
        <Link key={index} href={part.href} className={LINK_CLASS}>
          {part.label}
        </Link>
      );
    }
    return (
      <a
        key={index}
        href={part.href}
        className={LINK_CLASS}
        {...(part.external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {part.label}
      </a>
    );
  });
}

function Block({
  block,
  identity,
}: {
  block: LegalBlock;
  identity: LegalIdentity;
}) {
  if (block.type === "list") {
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed">
        {block.items.map((item, index) => (
          <li key={index}>
            <RichText parts={item} identity={identity} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <p className="text-[15px] leading-relaxed">
      <RichText parts={block.parts} identity={identity} />
    </p>
  );
}

export function LegalArticle({
  title,
  lede,
  updatedLabel,
  identity,
  sections,
  showToc,
}: {
  title: string;
  lede: readonly Inline[];
  updatedLabel: string;
  identity: LegalIdentity;
  sections: readonly LegalSection[];
  showToc: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-12 sm:px-6">
      <header className="flex flex-col gap-2">
        <Link href="/" className={`w-fit text-sm ${LINK_CLASS}`}>
          Back to Bustani
        </Link>
        <h1 className="font-heading text-[27px] leading-tight font-bold tracking-tight">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">Last updated {updatedLabel}</p>
      </header>

      {identity.hasMissing && (
        <p
          role="status"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm leading-relaxed font-semibold text-destructive"
        >
          Some business details are not set. Each missing value is marked in
          the text. Fill them in before launch.
        </p>
      )}

      <p className="text-[15px] leading-relaxed text-muted-foreground">
        <RichText parts={lede} identity={identity} />
      </p>

      {showToc && (
        <nav aria-label="On this page" className="rounded-2xl border bg-card p-4">
          <p className="text-sm font-semibold">On this page</p>
          <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className={`text-sm ${LINK_CLASS}`}>
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-heading`}
          className="flex scroll-mt-20 flex-col gap-3"
        >
          <h2
            id={`${section.id}-heading`}
            className="font-heading text-xl font-bold tracking-tight"
          >
            {section.heading}
          </h2>
          {section.blocks.map((block, index) => (
            <Block key={index} block={block} identity={identity} />
          ))}
        </section>
      ))}
    </main>
  );
}

export function LegalFallback() {
  return (
    <div
      className="flex animate-pulse flex-col gap-4 px-5 pt-6"
      aria-hidden="true"
    >
      <div className="h-4 w-28 rounded bg-muted" />
      <div className="h-8 w-3/4 rounded-lg bg-muted" />
      <div className="h-24 w-full rounded-2xl bg-muted" />
      <div className="h-40 w-full rounded-2xl bg-muted" />
    </div>
  );
}
