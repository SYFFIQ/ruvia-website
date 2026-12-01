import { Suspense, useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { CheckoutHeader, Header } from './components/Header';
import { Footer } from './components/Footer';
import { FlyLayer, MiniCart, SearchOverlay, Toasts } from './components/Overlays';
import { PageTransition } from './components/PageTransition';
import { Cursor } from './components/Cursor';
import { FlightLayer } from './components/SharedFlight';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/Product';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Confirmation from './pages/Confirmation';
import Gac101 from './pages/Gac101';
import Recipes from './pages/Recipes';
import RecipePage from './pages/Recipe';
import Farm from './pages/Farm';
import Membership from './pages/Membership';
import About from './pages/About';
import Login from './pages/Login';
import Account from './pages/Account';
import Help from './pages/Help';
import NotFound from './pages/NotFound';
import { useCatalogue } from './data/catalogue';

const TITLES: Record<string, string> = {
  '/': 'Ruvia · Gac fruit from Perlis',
  '/shop': 'Shop · Ruvia',
  '/cart': 'Your cart · Ruvia',
  '/checkout': 'Checkout · Ruvia',
  '/order-confirmation': 'Order confirmed · Ruvia',
  '/gac-fruit-101': 'Gac Fruit 101 · Ruvia',
  '/recipes': 'Recipes · Ruvia',
  '/farm-to-bottle': 'Farm-to-Bottle · Ruvia',
  '/membership': 'Ruvia Rewards',
  '/about': 'About us · Ruvia',
  '/login': 'Log in · Ruvia',
  '/account': 'My account · Ruvia',
  '/help': 'Help & legal · Ruvia',
};

/**
 * Remembers the scroll position of each history entry. Back and Forward return
 * to where you were; a new page starts at the top (or at its #anchor).
 */
function useScrollMemory() {
  const location = useLocation();
  const navType = useNavigationType();
  const saved = useRef(new Map<string, number>());
  const current = useRef(location.key);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const on = () => saved.current.set(current.current, window.scrollY);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return () => {
    current.current = location.key;
    const y = navType === 'POP' ? saved.current.get(location.key) : undefined;
    if (y !== undefined) {
      window.scrollTo(0, y);
      return;
    }
    const anchor = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (anchor) anchor.scrollIntoView();
    else window.scrollTo(0, 0);
  };
}

function Shell() {
  const location = useLocation();
  const checkout = location.pathname === '/checkout';
  const onEnter = useScrollMemory();

  useEffect(() => {
    document.title = TITLES[location.pathname] ?? 'Ruvia';
  }, [location.pathname]);

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      {checkout ? <CheckoutHeader /> : <Header />}
      <AnimatePresence mode="wait">
        <main id="main" tabIndex={-1} key={location.pathname} style={{ outline: 'none' }}>
          <PageTransition onEnter={onEnter}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/product/:slug" element={<ProductPage />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order-confirmation" element={<Confirmation />} />
              <Route path="/gac-fruit-101" element={<Gac101 />} />
              <Route path="/recipes" element={<Recipes />} />
              <Route path="/recipes/:slug" element={<RecipePage />} />
              <Route path="/farm-to-bottle" element={<Farm />} />
              <Route path="/membership" element={<Membership />} />
              <Route path="/about" element={<About />} />
              <Route path="/login" element={<Login />} />
              <Route path="/account" element={<Account />} />
              <Route path="/help" element={<Help />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            {!checkout && <Footer />}
          </PageTransition>
        </main>
      </AnimatePresence>
      <MiniCart />
      <SearchOverlay />
      <FlyLayer />
      <FlightLayer />
      <Toasts />
      <Cursor />
    </>
  );
}

export default function App() {
  // Re-render when product edits arrive from Ruvia Admin in another tab.
  useCatalogue();
  return (
    <Suspense fallback={null}>
      <Shell />
    </Suspense>
  );
}
