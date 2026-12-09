import Link from "next/link";
import "./profile-summary.css";

// The corporate profile as readable text, below the page-flip viewer.
// The viewer draws the PDF (public/pdf/corporate.pdf) as images in the
// browser, so without this the page has almost no text for readers using
// assistive tech or for search engines. Wording follows the PDF, lightly
// copy-edited. Keep it in step when the PDF changes.
//
// The PDF's report counts (60 strategic / 120 syndicated) are left out on
// purpose: other pages give different figures, and the company should
// confirm one set before it's repeated here.

const glance = [
  "Incorporated in 2011, with its corporate office in Chennai.",
  "Recognised in the commercial vehicle industry for its knowledge of truck, bus and trailer applications and the engineering behind them.",
  "Has designed and developed truck, bus and trailer application designs for a range of road mobility solutions.",
  "Has executed more than 10 strategic greenfield projects on a build, operate and transfer basis, such as dealerships, service set-ups and network creation.",
  "A team of 35 engineers and marketing specialists, supported by associates around the world.",
];

const services = [
  {
    name: "Connect",
    href: "/connect",
    tagline: "A cost-effective way to enter an evolving market and build relationships in new markets.",
    points: [
      "Trained resources deployed to serve the client organisation's functions",
      "Classified access to RACE's proprietary knowledge repository",
      "Long-term engagements focused on quick results at optimal cost",
      "Able to adapt as the business scenario changes",
    ],
    model:
      "Each engagement is mentored by the RACE management team and run by a programme manager with marketing skills and a dedicated team, with additional resources for manufacturing and operations, logistics, strategic sourcing and accounts, and engineering support for developing, testing and validating new products.",
  },
  {
    name: "Intellect",
    href: "/intellect",
    tagline:
      "One of RACE's core offerings. A market research and consulting team continuously tracks the Indian and global automotive markets, giving clients insight into market entry strategy, product launches, competitive strategy, megatrends, vehicle and component OEM strategies, regulatory tracking, customer behaviour and manufacturing feasibility.",
    offerings: [
      {
        title: "Syndicated and ready reports",
        text: "Market overview, trends and forecasts, drivers and restraints, market players, products and applications, business potential and the legal framework.",
        href: "/market-report",
      },
      {
        title: "Customised reports and growth strategies",
        text: "Voice of the customer, competitive framework analysis, price analysis, demand and supply analysis, business feasibility, product comparison, sourcing and procurement strategies, and sales and marketing strategies.",
      },
      {
        title: "Location-Based Intelligence",
        text: "Area- and application-specific surveys. The team has travelled more than 30,000 km across India studying logistics, routes and bridges to support hindrance-free movement of goods.",
        href: "/intellect/lbi",
      },
    ],
  },
  {
    name: "Technic",
    href: "/technic",
    tagline:
      "The RACE engineering team supports clients with application and interface engineering, helping them realise the full potential of their products and services. That starts with understanding the technical needs, operating conditions such as terrain, location and usage patterns, and packaging requirements, together with partners in the value chain.",
    offerings: [
      {
        title: "Syndicated product reports",
        text: "Segmentation and definitions, regulations and legal framework, applications, benchmarking and operating economics.",
      },
      {
        title: "Customised reports and product strategies",
        text: "Voice of the customer and quality function deployment (QFD), basic technical specifications, technical strategies and development guidelines.",
      },
      {
        title: "Manufacturing support",
        text: "Trained manufacturing resources and technicians for quick, effective product output.",
      },
      {
        title: "Quality and training support",
        text: "Trained resources for inspection, quality and training.",
      },
    ],
  },
];

const marketResearch = [
  { title: "Indian bus market" },
  { title: "Indian truck market", items: ["Indian trailer market, including a study on over-dimensional cargo", "Indian tipper market"] },
  {
    title: "Application-specific studies",
    items: [
      "Ambulance market in India",
      "School bus market in India",
      "Special purpose vehicle market",
      "Bulletproof vehicles in India",
      "Recreational vehicle market",
      "Reefer container market",
    ],
  },
  {
    title: "Aggregates and components",
    items: ["Retarder market", "Air suspension market", "Bus and truck air conditioner market", "Seat market"],
  },
];

const productResearch = [
  { title: "Technical study on Indian buses: product benchmarking", items: ["Intercity buses", "Intracity buses", "Tourist coaches"] },
  {
    title: "Technical study on Indian trucks",
    items: ["Tipper product benchmarking", "Trailers: flatbed, tipping, and modular hydraulic axle and extendable trailers"],
  },
];

const clientele = [
  "Original equipment manufacturers and dealers of trucks, buses and trailers",
  "Aggregate and component manufacturers",
  "Bus and truck fleet operators",
  "Wind energy and metal mining industries",
  "Media and knowledge partners",
];

const testimonials = [
  {
    quote:
      "RACE provided us with a holistic perspective on the Indian trailer market for semi-trailers. This valuable information is unique and helps us venture into the Indian trailer market with a strong business strategy.",
    by: "Oskar Flach, Managing Director, Schmitz Cargobull",
  },
  {
    quote:
      "As a transport and logistics company moving over-dimensional cargo, we are excited about our association with RACE. RACE's strategic market insights and domain expertise have enabled us to expand our customer base and create better value for our end customers.",
    by: "Ashok Choudhary, Managing Director, Sonu Cargo",
  },
  {
    quote:
      "RACE market research and analytical tools helped us select the best-in-class logistics service provider, empowering us to achieve best practices in the logistics vertical. The vendor evaluation report was very informative and useful.",
    by: "Velmurugan, Gamesa",
  },
];

function NestedList({ groups }) {
  return (
    <ul className="cps-list">
      {groups.map((g) => (
        <li key={g.title}>
          {g.title}
          {g.items ? (
            <ul>
              {g.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function ProfileSummary() {
  return (
    <section className="cps" aria-labelledby="cps-title">
      <div className="cps-inner">
        <header className="cps-head">
          <p className="cps-eyebrow">Research. Analytics. Consulting. Engineering.</p>
          <h1 id="cps-title">RACE Innovations Corporate Profile</h1>
          <p className="cps-lead">
            RACE Innovations is an automotive consulting firm specialising in commercial vehicles,
            their applications and logistics. This page summarises our corporate profile; flip
            through the full profile above or{" "}
            <a href="/pdf/corporate.pdf" download>
              download the PDF
            </a>
            .
          </p>
        </header>

        <div className="cps-grid">
          <div>
            <h2>Vision</h2>
            <p>
              To be an eminent, reliable automotive consulting firm operating worldwide, with success
              measured by the value we deliver to our clients by creating ideas, business
              intelligence and road maps for implementation.
            </p>
          </div>
          <div>
            <h2>Mission</h2>
            <p>
              To establish a customer-centric intellectual organisation by leveraging our deep
              research and engineering know-how, and to develop a global network of associates and
              partners that strengthens our market insight, technical expertise and reach.
            </p>
          </div>
        </div>

        <h2>Our philosophy</h2>
        <p>
          The RACE team is a well-known name in commercial vehicle, application and logistics
          projects. We work on business intelligence and innovative ideas, supported by robust
          research, analytics and consulting methodology, integrated with engineering, sourcing and
          manufacturing expertise and backed by marketing and go-to-market strategies, so that our
          work moves straight into implementation and creates real value for customers.
        </p>

        <h2>RACE at a glance</h2>
        <ul className="cps-list">
          {glance.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>

        <h2>Leadership</h2>
        <p>
          <strong>Rajesh Khanna, Chief Executive Officer.</strong> A mechanical engineering graduate
          with an MBA in international business, he has 23 years of experience in the truck and bus
          industry. Meet the{" "}
          <Link href="/about-us/management-team">management team</Link>.
        </p>

        <h2>Products and services</h2>
        {services.map((s) => (
          <div className="cps-service" key={s.name}>
            <h3>
              <Link href={s.href}>{s.name}</Link>
            </h3>
            <p>{s.tagline}</p>
            {s.points ? (
              <ul className="cps-list">
                {s.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : null}
            {s.model ? <p>{s.model}</p> : null}
            {s.offerings ? (
              <dl className="cps-offerings">
                {s.offerings.map((o) => (
                  <div key={o.title}>
                    <dt>{o.href ? <Link href={o.href}>{o.title}</Link> : o.title}</dt>
                    <dd>{o.text}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ))}

        <h2>Syndicated research</h2>
        <div className="cps-grid">
          <div>
            <h3>Market research</h3>
            <NestedList groups={marketResearch} />
          </div>
          <div>
            <h3>Product research</h3>
            <NestedList groups={productResearch} />
          </div>
        </div>
        <p>
          Browse current titles in our <Link href="/market-report">market reports</Link> and{" "}
          <Link href="/lbi-reports">LBI and ODC route survey reports</Link>.
        </p>

        <h2>Who we work with</h2>
        <ul className="cps-list">
          {clientele.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>

        <h2>What clients say</h2>
        <div className="cps-quotes">
          {testimonials.map((t) => (
            <figure key={t.by}>
              <blockquote>{t.quote}</blockquote>
              <figcaption>{t.by}</figcaption>
            </figure>
          ))}
        </div>

        <div className="cps-cta">
          <p>Want to know how RACE can help your business?</p>
          <Link href="/contact" className="cps-btn">
            Contact us
          </Link>
          <a href="/pdf/corporate.pdf" download className="cps-btn cps-btn-ghost">
            Download the profile (PDF)
          </a>
        </div>
      </div>
    </section>
  );
}
