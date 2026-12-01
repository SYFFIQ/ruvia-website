import { Link } from 'react-router-dom';
import { PageHero } from '../components/Commerce';
import { GacHalf } from '../components/GacFruitArt';
import { Btn } from '../components/Btn';
import { Parallax, ScrollText, SplitText } from '../components/Motion';
import { IconArrow, IconLeaf, IconShield, IconSpark } from '../components/Icons';

const TEAM = [
  { n: 'Muhammad Afeef Ikhwan bin Effendi', ini: 'AE', r: 'Product Manager', b: 'Gac research, formulation and supplier collaboration.' },
  { n: 'Muhammad Amirul bin Shalehudin', ini: 'AS', r: 'Marketing Manager', b: 'Market research, branding and campaigns.' },
  { n: 'Mohamad Syafiq bin Mohd Tohid', ini: 'ST', r: 'Quality Assurance Manager', b: 'Compliance, quality control and continuous improvement.' },
  { n: 'Zaim Muntasir bin Kamal', ini: 'ZK', r: 'IT Manager', b: 'E-commerce platform, security and real-time order tracking.' },
];

export default function About() {
  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'About us' }]}
        title="About Ruvia"
        lead="Malaysia’s first brand with a full range of health, beauty and cooking products made entirely from Gac fruit."
        aside={<div className="d-none d-lg-flex justify-content-end"><Parallax offset={60}><GacHalf size={200} /></Parallax></div>}
      />

      <section className="section-sm container-wide pt-0">
        <ScrollText
          className="t-statement mb-0"
          text="Ruvia was founded in 2026 to make Gac fruit easy to get in Malaysia. We sell online, straight from Perlis growers to your door, and every product supports the farming communities who grow it."
        />
      </section>

      <section className="section-sm container-wide pt-0">
        <div className="row g-3">
          {[
            ['Mission', 'To give people across Malaysia and beyond easy, direct access to premium, ethically sourced Gac products through e-commerce, while raising health awareness and supporting local agritech.'],
            ['Vision', 'To be Southeast Asia’s leading e-commerce brand for Gac fruit health and beauty, known for quality, scientific transparency and our commitment to rural farming communities.'],
          ].map(([t, b]) => (
            <div key={t} className="col-md-6">
              <div className="panel h-100 mv-card">
                <span className="eyebrow">{t}</span>
                <p className="mt-2 mb-0">{b}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section container-wide">
        <h2 className="mb-4"><SplitText text="Halal and quality" /></h2>
        <div className="row g-3">
          {[
            { i: IconShield, t: 'Halal ensured', b: 'Ingredients only from JAKIM-recognised Halal-certified suppliers, with no harsh chemicals.' },
            { i: IconLeaf, t: 'Certified farm', b: 'Our grower holds myGAP certification for safe, high-quality fruit.' },
            { i: IconSpark, t: 'Clean formulas', b: 'No artificial preservatives, synthetic colours or chemical additives. Up to 97% of nutrients kept.' },
          ].map((q) => (
            <div key={q.t} className="col-md-6 col-lg-3">
              <div className="rv-card h-100">
                <q.i width={28} className="text-success-ink" />
                <h3 className="h6 mt-3">{q.t}</h3>
                <p className="small text-muted-2 mb-0">{q.b}</p>
              </div>
            </div>
          ))}
          <div className="col-md-6 col-lg-3">
            <Link to="/farm-to-bottle" className="rv-card h-100 d-block text-decoration-none text-ink use-tile">
              <h3 className="h6">Where’s our supplier info?</h3>
              <p className="small text-muted-2">Superfruits Valley has its own page in Farm-to-Bottle, with batch tracing.</p>
              <span className="fw-semibold d-inline-flex align-items-center gap-2">Visit Farm-to-Bottle <IconArrow width={18} /></span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section container-wide pt-0">
        <div className="section-head">
          <h2><SplitText text="Meet the team" /></h2>
          <p className="text-muted-2 mb-0 measure-sm">Four students, one fruit. Ruvia is our ICT552 E-Commerce Technology project.</p>
        </div>
        <div className="row g-3">
          {TEAM.map((m) => (
            <div key={m.n} className="col-sm-6 col-lg-3">
              <article className="team-card">
                <div className="team-photo">
                  <span className="team-initials" aria-hidden>{m.ini}</span>
                  <span className="small team-photo-note">Photo placeholder</span>
                </div>
                <div className="p-3">
                  <h3 className="h6 mb-1">{m.n}</h3>
                  <p className="small fw-semibold mb-1">{m.r}</p>
                  <p className="small text-muted-2 mb-0">{m.b}</p>
                </div>
              </article>
            </div>
          ))}
        </div>
        <div className="mt-4 d-flex flex-wrap gap-2">
          <Btn to="/shop" size="lg">Shop the range</Btn>
          <Btn to="/help#contact" size="lg" variant="ghost">Contact us</Btn>
        </div>
      </section>
    </>
  );
}
