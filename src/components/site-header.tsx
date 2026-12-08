"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { syncCartAcrossTabs, useCart, useCartDrawer } from "@/lib/cart";
import { productAlt, productImage, searchCatalog } from "@/lib/catalog";
import { getCommerceCopy } from "@/lib/commerce-copy";
import { getDictionary } from "@/lib/dictionary";
import { otherLocale, type Locale } from "@/lib/store";
import { fittingPath } from "@/lib/try-on";
import { CartDrawer } from "./cart-view";
import { Price, useCurrency } from "./currency";
import { closeModal, openModal, wrapDialogFocus } from "./dialog-focus";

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
  ["shop", "/shop"],
  ["lookbook", "#lookbook"],
  ["fitting", fittingPath],
] as const;

type Panel = "menu" | "search";

function LocaleLink({ locale, path, query = "" }: { locale: Locale; path: string; query?: string }) {
  const alternate = otherLocale(locale);
  return <Link className="utility locale" href={`/${alternate}${path}${query ? `?${query}` : ""}`} hrefLang={alternate} aria-label={getDictionary(locale).language}><Icon name="globe" /><span>{locale.toUpperCase()}</span></Link>;
}

function LocaleLinkWithQuery({ locale, path }: { locale: Locale; path: string }) {
  const params = useSearchParams();
  return <LocaleLink locale={locale} path={path} query={params.toString()} />;
}

export function SiteHeader({ locale }: { locale: Locale }) {
  const messages = getDictionary(locale);
  const copy = getCommerceCopy(locale);
  const { currency, setCurrency } = useCurrency();
  const lines = useCart((state) => state.lines);
  const setDrawerOpen = useCartDrawer((state) => state.setOpen);
  const count = lines.reduce((sum, item) => sum + item.quantity, 0);
  const router = useRouter();
  const pathname = usePathname();
  const path = pathname.slice(locale.length + 1);
  const shopPath = `/${locale}/shop`;
  const [request, setRequest] = useState<{ panel: Panel } | null>(null);
  const panel = request?.panel;
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const wordmark = useRef<HTMLAnchorElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const items = panel === "search" ? searchCatalog(query, locale).slice(0, 5) : [];

  useEffect(() => syncCartAcrossTabs(), []);

  useEffect(() => {
    const element = dialog.current;
    if (panel && element && !element.open) {
      openModal(element);
      if (panel === "search") search.current?.focus();
    }
  }, [request, panel]);

  function close() {
    const element = dialog.current;
    if (!element?.open) return;
    closeModal(element);
    const { activeElement, body } = element.ownerDocument;
    if (!element.open && (activeElement === body || element.contains(activeElement))) {
      wordmark.current?.focus({ preventScroll: true });
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`${shopPath}?${new URLSearchParams({ q: query })}`);
    close();
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <button type="button" className="utility mobile-menu" aria-label={messages.menu} aria-haspopup="dialog" onClick={() => setRequest({ panel: "menu" })}><Icon name="menu" /></button>
          <Link ref={wordmark} className="wordmark" href={`/${locale}`} aria-label={`ltm · ${messages.home}`}>ltm</Link>
          <nav className="desktop-nav" aria-label={messages.menu}>
            {navigation.map(([name, href]) => <Link key={name} href={`/${locale}${href}`} aria-current={href === path ? "page" : undefined}>{messages[name]}</Link>)}
          </nav>
          <div className="header-utilities">
            <button type="button" className="utility" aria-label={messages.search} aria-haspopup="dialog" onClick={() => setRequest({ panel: "search" })}><Icon name="search" /></button>
            <Suspense fallback={<LocaleLink locale={locale} path={path} />}><LocaleLinkWithQuery locale={locale} path={path} /></Suspense>
            <button type="button" className="utility currency-switch" aria-label={`${messages.currency} (${currency})`} onClick={() => setCurrency(currency === "VND" ? "USD" : "VND")}><span aria-hidden="true">{currency === "VND" ? "₫" : "$"}</span><span>{currency}</span></button>
            <button type="button" className="utility" aria-label={`${messages.bag} (${count})`} aria-haspopup="dialog" onClick={() => setDrawerOpen(true)}><Icon name="bag" /><span className="bag-count" aria-hidden="true">{count}</span></button>
          </div>
        </div>
      </header>
      <dialog ref={dialog} className="site-dialog" data-panel={panel} aria-labelledby="site-dialog-title" onKeyDown={wrapDialogFocus}
        onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        {panel && <div className="dialog-content">
          <div className="dialog-head"><p className="dialog-title" id="site-dialog-title">{messages[panel]}</p><button type="button" className="utility" aria-label={messages.close} onClick={close}><Icon name="close" /></button></div>
          {panel === "menu" && <nav className="drawer-nav" aria-label={messages.menu}>{navigation.map(([name, href]) => <Link key={name} href={`/${locale}${href}`} onClick={close} aria-current={href === path ? "page" : undefined}>{messages[name]} <span aria-hidden="true">↗</span></Link>)}</nav>}
          {panel === "search" && (
            <div>
              <form action={shopPath} onSubmit={submitSearch}>
                <label htmlFor="sample-search">{copy.searchShop}</label>
                <input ref={search} id="sample-search" name="q" type="search" maxLength={120} placeholder={messages.searchPlaceholder} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
                <button className="button button-primary" type="submit">{copy.searchResults} <span aria-hidden="true">↗</span></button>
              </form>
              {query.trim() && <div className="header-search-results">
                {!items.length && <><p role="status" className="search-status">{messages.searchEmpty}</p>
                  <button className="button button-outline" type="button" onClick={() => { setQuery(""); search.current?.focus(); }}>{copy.clear}</button></>}
                <ul className="search-results">{items.map((product) => <li key={product.id}><Link className="header-result" href={`/${locale}/shop/${product.id}`} onClick={close}><Image src={productImage(product.id)} alt={productAlt(product, locale)} width={36} height={48} /><span>{product.name[locale]}<small>{product.color[locale]}</small></span><Price amounts={product.price} /></Link></li>)}</ul>
              </div>}
            </div>
          )}
        </div>}
      </dialog>
      <CartDrawer locale={locale} />
    </>
  );
}
