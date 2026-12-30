import { useEffect, useState } from "react";
import { primaryButtonStyle, secondaryButtonStyle } from "../ActionButton";
import { Icon } from "./HomeArt";
import { homeText, type Lang } from "./homeContent";
import { fetchCatalog, fetchSavedCatalog, searchable, searchCatalog, type CatalogItem } from "./testCatalog";

const FIRST_ITEMS = 6;

function useCatalog() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const logError = (error: unknown) => { if (!signal.aborted) console.error(error); };
    const saved = fetchSavedCatalog(signal)
      // The fresh list may already be here.
      .then(items => setCatalog(current => current.length > 0 ? current : items))
      .catch(logError);
    const fresh = fetchCatalog(signal)
      .then(items => { if (items.length > 0) setCatalog(items); })
      .catch(logError);
    void Promise.all([saved, fresh]).then(() => { if (!signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, []);

  return { catalog, isLoading };
}

function CatalogRow({ item, lang }: { item: CatalogItem; lang: Lang }) {
  const text = homeText[lang].finder;
  const arabic = item.arabic_name;
  const showArabicFirst = lang === "ar" && arabic;
  const names = (
    <span className="home-test-names">
      <span className="home-test-name">
        <bdi>{showArabicFirst ? arabic : item.name}</bdi>
        {item.tests && <span className="home-panel-tag">{text.panel}</span>}
      </span>
      {arabic && <span className="home-test-other-name"><bdi>{showArabicFirst ? item.name : arabic}</bdi></span>}
    </span>
  );

  if (!item.tests?.length) return <li className="home-test">{names}</li>;
  return (
    <li>
      <details>
        <summary className="home-test">{names}<Icon name="plus" size={20} className="home-test-toggle" /></summary>
        <p>{text.included} {item.tests.length}</p>
        <ul>{item.tests.map((test, index) => <li key={index}><bdi>{test}</bdi></li>)}</ul>
      </details>
    </li>
  );
}

function CatalogList({ items, lang }: { items: CatalogItem[]; lang: Lang }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <>
      <ul className="home-test-list">
        {(showAll ? items : items.slice(0, FIRST_ITEMS)).map((item, index) => <CatalogRow key={index} item={item} lang={lang} />)}
      </ul>
      {!showAll && items.length > FIRST_ITEMS && (
        <button type="button" className={`${primaryButtonStyle} my-3 text-base!`} onClick={() => setShowAll(true)}>
          {homeText[lang].finder.showAll} ({items.length})
        </button>
      )}
    </>
  );
}

export default function TestFinder({ lang, askUrl }: { lang: Lang; askUrl: string }) {
  const text = homeText[lang].finder;
  const { catalog, isLoading } = useCatalog();
  const [search, setSearch] = useState("");
  const query = searchable(search);
  const items = query ? searchCatalog(catalog, query) : [];

  return (
    <div className="home-finder">
      <h2><label htmlFor="home-test-search">{text.title}</label></h2>
      <p>{text.intro}</p>
      <div className="home-search">
        <Icon name="search" size={28} />
        <input id="home-test-search" type="search" autoComplete="off" placeholder={text.placeholder}
          value={search} onChange={event => setSearch(event.target.value)} />
      </div>
      <div className="home-common-tests">
        {text.commonTests.map(name => (
          <button key={name} type="button" aria-pressed={search === name}
            className={`${search === name ? primaryButtonStyle : secondaryButtonStyle} text-base!`} onClick={() => setSearch(name)}>{name}</button>
        ))}
      </div>
      <div aria-live="polite">
        {query && (
          <div className="home-tests">
            {items.length > 0
              ? <CatalogList key={query} items={items} lang={lang} />
              : <p>{isLoading ? text.loading : text.nothingFound}</p>}
          </div>
        )}
      </div>
      <div className="home-ask">
        <p>{text.ask}</p>
        <a href={askUrl} className={`${secondaryButtonStyle} text-lg!`}><Icon name="whatsapp" />{homeText[lang].whatsapp}</a>
      </div>
    </div>
  );
}
