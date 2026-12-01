import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import Offcanvas from 'react-bootstrap/Offcanvas';
import { useCart, useUI } from '../state/store';
import { PRODUCTS, formatRM } from '../data/products';
import { shippingRates } from '../data/catalogue';
import { RECIPES } from '../data/recipes';
import { useReducedMotion } from '../lib/env';
import { GacMark, IconBag, IconLock, IconMenu, IconSearch, IconUser, IconArrowLeft } from './Icons';

// Counted nav shows the size of the catalogue at a glance.
export const NAV: { to: string; label: string; count?: number }[] = [
  { to: '/shop', label: 'Shop', count: PRODUCTS.length },
  { to: '/gac-fruit-101', label: 'Gac Fruit 101' },
  { to: '/recipes', label: 'Recipes', count: RECIPES.length },
  { to: '/farm-to-bottle', label: 'Farm-to-Bottle' },
  { to: '/membership', label: 'Rewards' },
  { to: '/about', label: 'About' },
];

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Ruvia home">
      <GacMark />
      <span>Ruvia</span>
    </Link>
  );
}

/**
 * Fixed and always visible. On Home it starts tall with light text over the dark
 * hero, then turns into the light, compact header once the hero is scrolled past.
 */
export function Header() {
  const { count, setMiniOpen } = useCart();
  const { setSearchOpen, user } = useUI();
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  const home = pathname === '/';
  const [pastHero, setPastHero] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const on = () => {
      const hero = home ? document.querySelector<HTMLElement>('.hero') : null;
      const limit = hero ? hero.offsetHeight - 76 : 40;
      setPastHero(window.scrollY > limit);
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [home]);
  useEffect(() => setMenu(false), [pathname]);

  const overHero = home && !pastHero;

  return (
    <header className={`site-header ${overHero ? 'on-hero' : ''} ${pastHero ? 'is-compact' : ''}`} data-bs-theme={overHero ? 'dark' : 'light'}>
      <p className="announce mb-0">Free delivery on orders over {formatRM(shippingRates().freeOver).replace('.00', '')}<span className="d-none d-md-inline">&nbsp;in Peninsular Malaysia</span></p>
      <div className="container-wide header-row">
        <Brand />
        <nav className="main-nav d-none d-xl-flex" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to}>
              {n.label}
              {n.count !== undefined && <span className="nav-count">{n.count}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <button type="button" className="icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search products">
            <IconSearch />
          </button>
          <Link to={user ? '/account' : '/login'} className="icon-btn d-none d-sm-inline-grid" aria-label={user ? 'My account' : 'Log in'}>
            <IconUser />
          </Link>
          <button type="button" id="cart-target" className="cart-btn" onClick={() => setMiniOpen(true)} aria-label={`Cart, ${count} items`}>
            <IconBag />
            <span className="d-none d-md-inline">Cart</span>
            <motion.span
              key={count}
              className="count"
              initial={reduced ? false : { scale: 1.25 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {count}
            </motion.span>
          </button>
          <button type="button" className="icon-btn d-xl-none" onClick={() => setMenu(true)} aria-label="Open menu">
            <IconMenu />
          </button>
        </div>
      </div>

      <Offcanvas show={menu} onHide={() => setMenu(false)} placement="end" className="mobile-nav" data-bs-theme="light">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>Menu</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <nav aria-label="Mobile">
            {[{ to: '/', label: 'Home' }, ...NAV, { to: '/help', label: 'Help' }, { to: user ? '/account' : '/login', label: user ? 'My account' : 'Log in' }].map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}>
                {n.label}
                {'count' in n && n.count !== undefined && <span className="nav-count">{n.count}</span>}
              </NavLink>
            ))}
          </nav>
        </Offcanvas.Body>
      </Offcanvas>
    </header>
  );
}

export function CheckoutHeader() {
  return (
    <header className="site-header is-compact">
      <p className="announce mb-0">Test mode: no real money is taken</p>
      <div className="container-wide header-row">
        <Brand />
        <Link to="/cart" className="ms-auto d-inline-flex align-items-center gap-2 text-ink text-decoration-none small fw-semibold">
          <IconArrowLeft width={18} /> Back to cart
        </Link>
        <span className="d-none d-sm-inline-flex align-items-center gap-2 small text-muted-2 ms-4">
          <IconLock width={18} /> Secure checkout
        </span>
      </div>
    </header>
  );
}
