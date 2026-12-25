import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { homePath, homeText, type Lang } from "./homeContent";
import HomeRoute from "./HomePage";

// Used by prerender.mjs while the website is being built.
export function renderHome(lang: Lang) {
  const { pageTitle, pageDescription, centerName } = homeText[lang];
  const html = renderToString(
    <StaticRouter location={homePath[lang]}><HomeRoute lang={lang} /></StaticRouter>
  );
  return { html, title: pageTitle, description: pageDescription, centerName };
}
