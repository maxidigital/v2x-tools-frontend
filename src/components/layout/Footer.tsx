import type { ReactNode } from 'react';

/** The FAQ and the changelog live with the docs (public/doc). */
export const FAQ_URL = '/doc/faq.html';
export const CHANGELOG_URL = '/doc/changelog.html';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

function LegalLink({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger className="transition-colors hover:text-foreground">{title}</DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm text-muted-foreground [&_strong]:text-foreground [&_ul]:ml-4 [&_ul]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Footer() {
  return (
    <footer className="flex min-h-9 shrink-0 py-1 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-border px-4 text-xs text-muted-foreground">
      <span>
        © {new Date().getFullYear()} asn1click · a product of{' '}
        <a className="transition-colors hover:text-foreground" href="https://v2xnow.de" target="_blank" rel="noreferrer">
          v2xnow.de
        </a>
      </span>
      <span title="All services and data run in the European Union (Netherlands)">Hosted in the EU</span>
      <LegalLink title="Impressum">
        <p>
          <strong>Maximiliano Bottazzi</strong>
          <br />
          Lichtenrader Str. 47
          <br />
          12049 Berlin, Deutschland
        </p>
        <p>
          <strong>E-Mail:</strong> hello@v2xnow.de
          <br />
          <strong>Telefon:</strong> +49 176 78188784
        </p>
        <p>
          <strong>Verantwortlich nach § 55 Abs. 2 RStV:</strong>
          <br />
          Maximiliano Bottazzi, Lichtenrader Str. 47, 12049 Berlin
        </p>
        <p>
          <strong>Hinweis:</strong> Diese Website dient ausschließlich zu Informationszwecken und
          stellt derzeit kein kommerzielles Angebot dar.
        </p>
      </LegalLink>
      {/* One policy for web tools, API and MCP: the doc page (the Claude connectors directory links it too). */}
      <a className="transition-colors hover:text-foreground" href="/doc/privacy.html" target="_blank" rel="noreferrer">
        Privacy Policy
      </a>
      <LegalLink title="Terms of Use & Disclaimer">
        <p className="text-center font-bold text-destructive">USE AT YOUR OWN RISK</p>
        <p>This tool is provided "as is" without any warranties or guarantees.</p>
        <p>
          <strong>No liability:</strong>
        </p>
        <ul>
          <li>We are not responsible for any consequences arising from the use of decoded data</li>
          <li>Users assume full responsibility for decisions made based on our results</li>
          <li>No liability for damages, losses, or issues caused by using this service</li>
        </ul>
        <p>
          <strong>Accuracy:</strong> Decoding results may contain errors — always verify critical
          data independently. Not intended for safety-critical applications.
        </p>
        <p className="border-t border-border pt-2 text-center font-semibold">
          By using this website, you acknowledge and accept these terms.
        </p>
      </LegalLink>
      <a className="transition-colors hover:text-foreground" href="/contact.html">
        Contact
      </a>
      <a className="transition-colors hover:text-foreground" href="/doc/" target="_blank" rel="noreferrer">
        Docs
      </a>
      <a className="transition-colors hover:text-foreground" href={FAQ_URL} target="_blank" rel="noreferrer">
        FAQ
      </a>
      <a className="transition-colors hover:text-foreground" href={CHANGELOG_URL} target="_blank" rel="noreferrer">
        What's new
      </a>
    </footer>
  );
}
