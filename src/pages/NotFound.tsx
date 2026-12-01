import { motion } from 'motion/react';
import { GacWhole } from '../components/GacFruitArt';
import { Btn } from '../components/Btn';
import { useReducedMotion } from '../lib/env';

export default function NotFound() {
  const reduced = useReducedMotion();
  return (
    <section className="page-top container text-center pb-5" style={{ minHeight: '60vh' }}>
      <motion.div className="d-inline-block" drag={!reduced} dragSnapToOrigin dragElastic={0.6} style={{ touchAction: 'none', cursor: reduced ? 'default' : 'grab' }}>
        <GacWhole size={160} />
      </motion.div>
      <h1 className="mt-3">This page fell off the vine</h1>
      <p className="lead mx-auto mt-2">The link may be old or mistyped. Try the shop, or head back home.</p>
      <div className="d-flex justify-content-center gap-2 mt-4">
        <Btn to="/" size="lg">Go home</Btn>
        <Btn to="/shop" size="lg" variant="ghost">Shop all products</Btn>
      </div>
    </section>
  );
}
