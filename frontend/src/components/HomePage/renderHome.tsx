import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { homeText, type Lang } from "./homeContent";
import HomeRoute from "./HomePage";

// Used by prerender.mjs while the website is being built.
export function renderHome(lang: Lang) {
  const { pageTitle, pageDescription, centerName } = homeText[lang];
  const html = renderToString(
    <StaticRouter location={lang === "ar" ? "/" : "/en"}><HomeRoute lang={lang} /></StaticRouter>
  );
  return { html, title: pageTitle, description: pageDescription, centerName };
}
