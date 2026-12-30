// Runs after "vite build". Saves the English and Arabic home pages with their full text inside,
// so search engines and AI tools can read them without running any code.
// Sign-in and the internal system open from app.html, which starts empty.
// It also saves the lab's test list, for the home page search to use while the backend wakes up.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer, loadEnv } from "vite";

process.env.NODE_ENV = "production";

// Signed-in people skip the home page, so it is emptied before it can show.
const skipWhenSignedIn = appTitle => `<script>try {
      if (localStorage.getItem("auth_user")) {
        document.getElementById("root").replaceChildren();
        document.title = ${JSON.stringify(appTitle)};
        document.documentElement.lang = "en";
        document.documentElement.removeAttribute("dir");
      }
    } catch { /* Storage is blocked, so nobody is signed in. */ }</script>`;

function replaceOnce(page, pattern, value) {
  if (page.split(pattern).length !== 2) throw new Error(`Expected exactly one ${pattern} in index.html`);
  return page.replace(pattern, () => value);
}

const escapeText = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// The site still works without this copy, so a backend that is down does not stop the build.
async function saveCatalog() {
  const url = `${loadEnv("production", process.cwd(), "VITE_").VITE_API_BASE_URL}/public/lab_catalog`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const catalog = await response.json();
      if (!catalog.tests?.length) throw new Error("the list is empty");
      await writeFile("dist/lab_catalog.json", JSON.stringify(catalog));
      console.log(`Saved the test list: ${catalog.tests.length} tests and ${catalog.panels.length} panels.`);
      return;
    } catch (error) {
      console.warn(`Could not save the test list (attempt ${attempt}): ${error.message}`);
    }
  }
}

await saveCatalog();

const emptyPage = await readFile("dist/index.html", "utf8");
// Only the home page is loaded here, so it does not need vite.config.ts.
const vite = await createServer({
  configFile: false,
  mode: "production",
  appType: "custom",
  resolve: { extensions: [".tsx", ".ts", ".mjs", ".js", ".json"] },
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false },
});

try {
  const appTitle = emptyPage.match(/<title>([^<]*)<\/title>/)[1];
  const { renderHome } = await vite.ssrLoadModule("/src/components/HomePage/renderHome.tsx");
  const pages = ["en", "ar"].map(lang => {
    const { html, title, description, centerName } = renderHome(lang);
    // React puts the page's links before its content. They belong in the head.
    const headLinks = html.match(/^(?:<link[^>]*>)*/)[0];
    const content = html.slice(headLinks.length);

    let page = replaceOnce(emptyPage, '<html lang="en">', `<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">`);
    page = replaceOnce(page, /<title>[^<]*<\/title>/, `<title>${escapeText(title)}</title>`);
    page = replaceOnce(page, /<meta name="description"[^>]*>/, `<meta name="description" content="${escapeText(description)}" />`);
    page = replaceOnce(page, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escapeText(centerName)}" />`);
    page = replaceOnce(page, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escapeText(description)}" />`);
    page = replaceOnce(page, "</head>", `${headLinks}\n  </head>`);
    return replaceOnce(page, '<div id="root"></div>', `<div id="root">${content}</div>\n    ${skipWhenSignedIn(appTitle)}`);
  });

  await mkdir("dist/ar", { recursive: true });
  await writeFile("dist/app.html", emptyPage);
  await writeFile("dist/index.html", pages[0]);
  await writeFile("dist/ar/index.html", pages[1]);
  console.log("Saved the English and Arabic home pages with their full text.");
} finally {
  await vite.close();
}
