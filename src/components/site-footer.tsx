import Link from "next/link";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";

export function SiteFooter({ locale }: { locale: Locale }) {
  const messages = getDictionary(locale);
  return (
    <footer className="site-footer">
      <div className="section-shell">
        <div className="footer-columns">
          <div>
            <span className="eyebrow">{messages.edition}</span>
            <h2>{messages.footerTitle}</h2>
            <p>{messages.footerText}</p>
            <span className="footer-note">{messages.newsletter}</span>
          </div>
          <nav aria-label={messages.explore}>
            <span className="eyebrow">{messages.explore}</span>
            <Link href={`/${locale}#new`}>{messages.arrival}</Link>
            <Link href={`/${locale}/shop`}>{messages.shop}</Link>
            <Link href={`/${locale}${fittingPath}`}>{messages.fitting}</Link>
            <Link href={`/${locale}#lookbook`}>{messages.lookbook}</Link>
          </nav>
          <div className="footer-support">
            <span className="eyebrow">{messages.help}</span>
            <p>{messages.returns}</p>
            <p>{messages.privacy}</p>
            <small>{messages.helpNotice}</small>
          </div>
        </div>
        <div className="footer-mark" aria-hidden="true">ltm</div>
        <div className="footer-bottom"><p>© ltm <span aria-hidden="true">·</span> VI / EN <span aria-hidden="true">·</span> VND / USD</p><a href="#top">{messages.top} <span aria-hidden="true">↑</span></a></div>
      </div>
    </footer>
  );
}
