"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { productImage, searchCatalog } from "@/lib/catalog";
import { getDictionary } from "@/lib/dictionary";
import { otherLocale, type Locale } from "@/lib/store";
import { Price, useCurrency } from "./currency";

const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  search: "m15.5 15.5 4.5 4.5M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18m-9-9c2 2.4 3 5.4 3 9s-1 6.6-3 9c-2-2.4-3-5.4-3-9s1-6.6 3-9Z",
  bag: "M5 8h14l1 13H4L5 8Zm4 1V6a3 3 0 0 1 6 0v3",
  close: "m6 6 12 12M18 6 6 18",
} as const;

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

const navigation = [
  ["arrival", "#new"],
  ["shop", "#shop"],
  ["lookbook", "#lookbook"],
  ["fitting", "#fitting"],
] as const;

type Panel = "menu" | "search" | "bag";

export function SiteHeader({ locale }: { locale: Locale }) {
  const messages = getDictionary(locale);
  const { currency, setCurrency } = useCurrency();
  const [scrolled, setScrolled] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const alternate = otherLocale(locale);
  const items = panel === "search" ? searchCatalog(query, locale) : [];

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (panel && element && !element.open) {
      element.showModal();
      if (panel === "search") search.current?.focus();
    }
  }, [panel]);

  const close = () => dialog.current?.close();

  return (
    <>
      <header className="site-header" data-scrolled={scrolled}>
        <div className="header-inner">
          <button type="button" className="utility mobile-menu" aria-label={messages.menu} aria-haspopup="dialog" onClick={() => setPanel("menu")}><Icon name="menu" /></button>
          <a className="wordmark" href="#top" aria-label={`ltm · ${messages.home}`}>ltm</a>
          <nav className="desktop-nav" aria-label={messages.menu}>
            {navigation.map(([name, href]) => <a key={name} href={href}>{messages[name]}</a>)}
          </nav>
          <div className="header-utilities">
            <button type="button" className="utility" aria-label={messages.search} aria-haspopup="dialog" onClick={() => setPanel("search")}><Icon name="search" /></button>
            <Link className="utility locale" href={`/${alternate}`} hrefLang={alternate} aria-label={messages.language}><Icon name="globe" /><span>{locale.toUpperCase()}</span></Link>
            <button type="button" className="utility currency-switch" aria-label={`${messages.currency} (${currency})`} onClick={() => setCurrency(currency === "VND" ? "USD" : "VND")}><span aria-hidden="true">{currency === "VND" ? "₫" : "$"}</span><span>{currency}</span></button>
            <button type="button" className="utility" aria-label={messages.bag} aria-haspopup="dialog" onClick={() => setPanel("bag")}><Icon name="bag" /><span className="bag-count" aria-hidden="true">0</span></button>
          </div>
        </div>
      </header>
      <dialog ref={dialog} className="site-dialog" data-panel={panel} aria-labelledby="site-dialog-title" onClose={() => setPanel(null)} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        <div className="dialog-content">
          <div className="dialog-head"><h2 id="site-dialog-title">{panel && messages[panel]}</h2><button type="button" className="utility" aria-label={messages.close} onClick={close}><Icon name="close" /></button></div>
          {panel === "menu" && <nav className="drawer-nav" aria-label={messages.menu}>{navigation.map(([name, href]) => <a key={name} href={href} onClick={close}>{messages[name]} <span aria-hidden="true">↗</span></a>)}</nav>}
          {panel === "search" && (
            <div>
              <label htmlFor="sample-search">{messages.searchPrompt}</label>
              <input ref={search} id="sample-search" type="search" placeholder={messages.searchPlaceholder} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
              {query.trim() && <div aria-live="polite"><p className="search-status">{items.length ? `${items.length} ${messages.products}` : messages.searchEmpty}</p>
                <ul className="search-results">{items.map((product) => <li key={product.id}><Image src={productImage(product.id)} alt="" width={36} height={48} /><span>{product.name[locale]}<small>{product.color[locale]}</small></span><Price amounts={product.price} /></li>)}</ul>
              </div>}
            </div>
          )}
          {panel === "bag" && <div className="bag-preview"><p>{messages.bagEmpty}</p><a className="button button-primary" href="#new" onClick={close}>{messages.heroPrimary}</a></div>}
        </div>
      </dialog>
    </>
  );
}
