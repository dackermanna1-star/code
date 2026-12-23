// Line icons, drawn on a 24 grid.
const S = (d, o = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" ${o}>${d}</svg>`;
export const ICON = {
  health: S('<path d="M9.4 3.6h5.2v5.8h5.8v5.2h-5.8v5.8H9.4v-5.8H3.6V9.4h5.8z"/>'),
  armor: S('<path d="M12 3l7.4 2.6v6.2c0 4.4-3 7.7-7.4 9.4-4.4-1.700-7.400-5-7.400-9.400V5.600z"/><path d="M8 9.200h8M8 12.600h8" stroke-width="1.300"/>'),
  frag: S('<path d="M10 4h4v3h-4z"/><path d="M14 5.200h4.200L20 9.400"/><path d="M12 7.200c4 0 6.600 2.900 6.600 6.700S16 20.800 12 20.800 5.400 17.800 5.400 13.900 8 7.200 12 7.200z"/><path d="M8.300 11h7.400M7.600 14.600h8.800" stroke-width="1.200"/>'),
  kit: S('<path d="M3.600 7.600h16.800v12H3.600zM8.600 7.400V4.600h6.800v2.800"/><path d="M12 10.600v6M9 13.600h6"/>'),
  light: S('<path d="M4 9h7l4-3v12l-4-3H4z"/><path d="M18 8.500l2.400-1.400M18.600 12H21.400M18 15.500l2.400 1.400" stroke-width="1.300"/>'),
  skull: S('<path d="M12 3.400c-4.700 0-8 3.300-8 7.500 0 2.500 1.200 4.200 3 5.400v3.800h10v-3.800c1.800-1.200 3-2.900 3-5.400 0-4.200-3.300-7.500-8-7.500z"/><path d="M8.400 11h1.800M13.800 11h1.800M12 14v1.800M10 20v-2.400M14 20v-2.400" stroke-width="1.500"/>'),
};
