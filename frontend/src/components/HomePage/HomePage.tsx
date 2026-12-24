import { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import emblem from "../../assets/home/emblem.webp";
import receptionPhoto from "../../assets/home/reception.webp";
import dentalPhoto from "../../assets/home/dental.webp";
import { Icon, TubeRack, type IconName } from "./HomeArt";
import { homeText, type Lang } from "./homeContent";
import TestFinder from "./TestFinder";
import "./HomePage.css";

const SITE_URL = "https://www.alsahamed.com";
const LOGIN_PATH = "/login";
const LAB_PHONE = { href: "tel:+9615467663", label: "05/467663" };
const MOBILE_PHONE = { href: "tel:+96181804702", label: "81/804702" };
const EMAIL = "alsaha.med@hotmail.com";
// Opens the lab itself in Google Maps, in the app on a phone.
const MAP_URL = "https://www.google.com/maps?cid=11455355606837344462";
const FACEBOOK_URL = "https://www.facebook.com/p/Al-Saha-Medical-Centre-100057653040702/";
const INSTAGRAM_URL = "https://www.instagram.com/alsaha_medicalcenter/";
const FONTS_URL = "https://fonts.googleapis.com/css2?family=Alexandria:wght@500;600&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap";

const whatsappUrl = (message?: string) =>
  `https://wa.me/96181804702${message ? `?text=${encodeURIComponent(message)}` : ""}`;

// Read by Google for the name, address and opening hours in search results.
const labDetails = JSON.stringify({
  "@context": "https://schema.org",
  "@type": ["MedicalClinic", "DiagnosticLab"],
  name: homeText.en.centerName,
  alternateName: [homeText.ar.centerName, homeText.en.labName, homeText.ar.labName],
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo.png`,
  image: `${SITE_URL}/logo.png`,
  telephone: ["+961 5 467 663", "+961 81 804 702"],
  email: EMAIL,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Hadi Nasrallah intersection, Al Nour Building, 1st floor",
    addressLocality: "Al Kafaat",
    addressCountry: "LB",
  },
  hasMap: MAP_URL,
  geo: { "@type": "GeoCoordinates", latitude: 33.8382685, longitude: 35.5174866 },
  sameAs: [FACEBOOK_URL, INSTAGRAM_URL],
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "07:30",
      closes: "17:00",
    },
    { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "07:30", closes: "14:00" },
  ],
});

const OPENS_AT = 7 * 60 + 30;
const WEEKDAY_CLOSES_AT = 17 * 60;
const SATURDAY_CLOSES_AT = 14 * 60;

function openingStatus(now: Date, text: (typeof homeText)[Lang]["hours"]) {
  // The visitor may be abroad, so always use the time in Beirut.
  const beirut = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Beirut" }));
  const isSunday = beirut.getDay() === 0;
  const isSaturday = beirut.getDay() === 6;
  const minutes = beirut.getHours() * 60 + beirut.getMinutes();
  const closesAt = isSaturday ? SATURDAY_CLOSES_AT : WEEKDAY_CLOSES_AT;

  if (!isSunday && minutes >= OPENS_AT && minutes < closesAt) {
    return { isOpen: true, label: `${text.openUntil} ${isSaturday ? text.saturdayClose : text.weekdayClose}` };
  }
  const nextDay = !isSunday && minutes < OPENS_AT ? text.today : isSaturday ? text.monday : text.tomorrow;
  return { isOpen: false, label: `${text.closedOpens} ${nextDay} ${text.openingTime}` };
}

function signedInPath() {
  try {
    const user = JSON.parse(localStorage.getItem("auth_user") ?? "null") as { role?: string } | null;
    if (!user) return null;
    return user.role === "admin" ? "/visits" : "/my-visits";
  } catch {
    return null;
  }
}

function usePageDetails(lang: Lang) {
  useEffect(() => {
    const root = document.documentElement;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previous = { title: document.title, lang: root.lang, dir: root.dir, description: description?.content };
    document.title = homeText[lang].pageTitle;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    if (description) description.content = homeText[lang].pageDescription;
    return () => {
      document.title = previous.title;
      root.lang = previous.lang;
      root.dir = previous.dir;
      if (description) description.content = previous.description ?? "";
    };
  }, [lang]);
}

function ActionTile({ href, icon, label, hint, primary }: {
  href: string;
  icon: IconName;
  label: string;
  hint: string;
  primary?: boolean;
}) {
  return (
    <a href={href} className={`home-tile${primary ? " home-tile-primary" : ""}`}>
      <Icon name={icon} size={30} />
      <span>
        <span className="home-tile-label">{label}</span>
        <bdi className="home-tile-hint">{hint}</bdi>
      </span>
    </a>
  );
}

function HomePage({ lang }: { lang: Lang }) {
  const text = homeText[lang];
  const isArabic = lang === "ar";
  const { isOpen, label: openingLabel } = openingStatus(new Date(), text.hours);
  usePageDetails(lang);

  return (
    <div className="home" id="top" lang={lang} dir={isArabic ? "rtl" : "ltr"}>
      <link rel="stylesheet" href={FONTS_URL} />
      <link rel="canonical" href={`${SITE_URL}${isArabic ? "/" : "/en"}`} />
      <link rel="alternate" hrefLang="ar" href={`${SITE_URL}/`} />
      <link rel="alternate" hrefLang="en" href={`${SITE_URL}/en`} />
      <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}/`} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: labDetails }} />

      <header className="home-header">
        <div className="home-wrap">
          <a href="#top" className="home-brand" aria-label={text.shortName}>
            <img src={emblem} alt="" width="45" height="56" />
            <span>{text.shortName}</span>
          </a>
          <nav className="home-nav">
            {Object.entries(text.nav).map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>
          <div className="home-header-actions">
            <Link to={isArabic ? "/en" : "/"} lang={isArabic ? "en" : "ar"} className="home-language">{text.otherLanguage}</Link>
            <a href={LOGIN_PATH} className="home-button">{text.results}</a>
          </div>
        </div>
      </header>

      <main>
        <section className="home-hero">
          <div className="home-wrap">
            <div className="home-intro">
              <h1>{text.centerName}</h1>
              <p className="home-lead">{text.lead}</p>
              <p className={`home-status${isOpen ? " home-status-open" : ""}`}>{openingLabel}</p>
              <div className="home-parts">
                <a href="#tests"><Icon name="laboratory" size={26} />{text.nav.tests}</a>
                <a href="#clinics"><Icon name="clinics" size={26} />{text.nav.clinics}</a>
              </div>
            </div>
            <div className="home-rack"><TubeRack /></div>
            <div className="home-tiles">
              <ActionTile href={LOGIN_PATH} icon="results" label={text.results} hint={text.resultsHint} primary />
              <ActionTile href={whatsappUrl()} icon="whatsapp" label={text.whatsapp} hint={text.whatsappHint} />
              <ActionTile href={LAB_PHONE.href} icon="call" label={text.call} hint={LAB_PHONE.label} />
              <ActionTile href={MAP_URL} icon="location" label={text.location} hint={text.locationHint} />
            </div>
          </div>
        </section>

        <section id="tests" className="home-wrap home-section">
          <TestFinder lang={lang} askUrl={whatsappUrl(text.finder.askMessage)} />
          <div className="home-visit">
            <Icon name="home" size={52} />
            <div>
              <h2>{text.homeVisit.title}</h2>
              <p>{text.homeVisit.text}</p>
            </div>
            <a href={whatsappUrl(text.homeVisit.message)} className="home-button home-button-light">{text.homeVisit.button}</a>
          </div>
        </section>

        <section id="clinics" className="home-clinics">
          <div className="home-wrap">
            <h2>{text.clinics.title}</h2>
            <p>{text.clinics.intro}</p>
            <div className="home-clinics-columns">
              <div className="home-dental">
                <img src={dentalPhoto} alt={text.clinics.dentalAlt} width="1110" height="813" loading="lazy" />
                <h3>{text.clinics.dental}</h3>
                <p>{text.clinics.dentalServices}</p>
              </div>
              <div className="home-clinic-groups">
                {text.clinics.groups.map(group => (
                  <div key={group.title}>
                    <h3>{group.title}</h3>
                    <ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
                  </div>
                ))}
                <a href={whatsappUrl(text.clinics.message)} className="home-button">{text.clinics.button}</a>
              </div>
            </div>
          </div>
        </section>

        <section className="home-wrap home-section home-steps">
          <img src={receptionPhoto} alt={text.steps.photoAlt} width="752" height="422" loading="lazy" />
          <div>
            <h2>{text.steps.title}</h2>
            <ol>
              {text.steps.items.map((step, index) => (
                <li key={step.title}>
                  <span aria-hidden="true">{index + 1}</span>
                  <div><h3>{step.title}</h3><p>{step.text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="insurance" className="home-wrap home-section">
          <h2>{text.insurance.title}</h2>
          <p>{text.insurance.intro}</p>
          <div className="home-insurance">
            {text.insurance.groups.map(group => (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <ul>{group.items.map(item => <li key={item}><bdi>{item}</bdi></li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section id="questions" className="home-wrap home-section home-questions">
          <h2>{text.questions.title}</h2>
          <div>
            {text.questions.items.map((item, index) => (
              <details key={item.question} open={index === 0}>
                <summary><span>{item.question}</span><Icon name="plus" /></summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contact" className="home-contact">
          <div className="home-wrap">
            <div>
              <h2>{text.contact.title}</h2>
              <dl>
                <dt>{text.contact.addressLabel}</dt>
                <dd>{text.contact.address}</dd>
                <dt>{text.contact.phoneLabel}</dt>
                <dd className="home-phones">
                  {[LAB_PHONE, MOBILE_PHONE].map(phone => <a key={phone.href} href={phone.href}><bdi dir="ltr">{phone.label}</bdi></a>)}
                </dd>
                <dt>{text.contact.emailLabel}</dt>
                <dd><a href={`mailto:${EMAIL}`}><bdi dir="ltr">{EMAIL}</bdi></a></dd>
                <dt>{text.contact.hoursLabel}</dt>
                <dd>
                  {text.contact.hours.map(({ day, time }) => (
                    <span key={day} className="home-hours"><span>{day}</span><span>{time}</span></span>
                  ))}
                </dd>
              </dl>
            </div>
            <div className="home-map">
              <Icon name="location" size={64} />
              <a href={MAP_URL} className="home-button home-button-light">{text.contact.map}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="home-wrap home-footer">
        <span>{text.centerName}</span>
        <span className="home-social">
          <a href={FACEBOOK_URL}><Icon name="facebook" size={22} />Facebook</a>
          <a href={INSTAGRAM_URL}><Icon name="instagram" size={22} />Instagram</a>
        </span>
        <a href={LOGIN_PATH}>{text.signIn}</a>
      </footer>
    </div>
  );
}

// People who are already signed in go straight to their own page.
export default function HomeRoute({ lang }: { lang: Lang }) {
  const path = signedInPath();
  return path ? <Navigate to={path} replace /> : <HomePage lang={lang} />;
}
