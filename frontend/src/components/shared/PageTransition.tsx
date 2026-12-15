import * as React from 'react';
import { motion } from 'motion/react';
import { PAGE_VARIANTS } from '@/lib/motion';

export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div variants={PAGE_VARIANTS} initial="initial" animate="animate">
      {children}
    </motion.div>
  );
}
