import {Breadcrumbs} from "../gridline";
import {useTitle} from "./useTitle";

const Ext = ({href, children}: {href: string; children: string}) => <a href={href} target="_blank" rel="noopener">{children}</a>;

/** /privacy/: what the site collects, its use of YouTube (whose API terms ask for this page) and whose data it shows.
 * Keep it true: it describes lib/analytics.ts, index.html's GoatCounter script and the pipelines' sources. */
export function PrivacyPage() {
  useTitle("Privacy and credits");
  return <article className="shell-prose">
    <div className="page-head">
      <Breadcrumbs items={[{label: "Home", href: "/"}, {label: "Privacy and credits"}]} />
      <h1 className="display-l">Privacy and credits</h1>
      <p className="body-l lede">jharg.com is a personal, non-commercial site. It has no accounts, adverts or cookies.</p>
    </div>

    <h2 className="heading-2">What's collected</h2>
    <p>
      Visits are counted with <Ext href="https://posthog.com/privacy">PostHog</Ext>, on servers in the EU,
      and <Ext href="https://www.goatcounter.com/help/privacy">GoatCounter</Ext>. They record the pages opened, the site
      you came from, the kind of browser, device and screen, the country, what's clicked, how fast pages load and any
      errors. Neither uses cookies, and the site never learns who you are. It's used to see what's read and what's broken.
    </p>
    <p>
      To stop this browser being counted, add <code>?analytics=off</code> to the address of any page here and open it
      (<code>?analytics=on</code> undoes it). That choice, Day or Night if you pick one, and hiding recent results on
      the cycling pages if you turn it on, are the only things the site keeps in your browser.
    </p>
    <p>
      The site is hosted by GitHub, which logs visitors' IP addresses for security:
      see <Ext href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</Ext>.
    </p>

    <h2 className="heading-2">YouTube</h2>
    <p>
      The cyclocross and road pages use YouTube API Services to find race highlights on official channels. They keep
      public details of those videos (title, date, length), check them again every week and drop any that have been taken
      down. They never touch your YouTube account or anything about you.
    </p>
    <p>
      The videos' pictures load from YouTube's servers, so Google sees your IP address and browser when they do, and may
      use cookies once you open a video: see the <Ext href="https://policies.google.com/privacy">Google Privacy Policy</Ext>.
      By using the video links you agree to the <Ext href="https://www.youtube.com/t/terms">YouTube Terms of Service</Ext>.
    </p>

    <h2 className="heading-2">Data and fonts</h2>
    <ul>
      <li>Transmission charges and AAHEDC: supported by National Energy SO Open Data, under
        the <Ext href="https://www.neso.energy/data-portal/neso-open-licence">NESO Open Data Licence</Ext>.</li>
      <li>Distribution charges: the network operators' published charging statements.</li>
      <li>Race results and calendars: UCI DataRide, the UCI calendar, official results sheets and race organisers' sites. The site isn't connected
        with the UCI or any race.</li>
      <li>Race routes and some calendars: Wikipedia,
        under <Ext href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Ext>; some riders' names: Wikidata.</li>
      <li>Riders: names, nations, birth dates or years and results, all from those sources. Anyone who is or may be under 18
        is left off the <a href="/riders/">riders pages</a>, as far as the published birth dates and categories
        show. To have a page corrected or taken down, see below.</li>
      <li>Fonts: Instrument Sans (<a href="/licences/OFL-InstrumentSans.txt">licence</a>) and Martian Mono
        (<a href="/licences/OFL-MartianMono.txt">licence</a>), both under the SIL Open Font License.</li>
    </ul>

    <h2 className="heading-2">Questions and corrections</h2>
    <p>
      If something here is wrong, or is yours and shouldn't be
      here, <Ext href="https://github.com/j-harg/jharg.com/issues">open an issue on GitHub</Ext>.
    </p>
    <p className="caption muted">Last changed 15 December 2026.</p>
  </article>;
}
