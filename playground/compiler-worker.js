import { compileDetailed } from 'tailwind-svg';

self.addEventListener('message', ({ data: { revision, source, motion } }) => {
  self.postMessage({ revision, ...compileDetailed(source, { motion }) });
});
