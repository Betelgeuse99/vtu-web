import gotvLogo from '../assets/logos/gotv.png';
import dstvLogo from '../assets/logos/dstv.png';
import startimesLogo from '../assets/logos/startimes.png';
import showmaxLogo from '../assets/logos/showmax.png';

import abaLogo from '../assets/logos/aba-electric.jpg';
import abujaLogo from '../assets/logos/abuja-electric.png';
import beninLogo from '../assets/logos/benin-electric.png';
import ekoLogo from '../assets/logos/eko-electric.png';
import enuguLogo from '../assets/logos/enugu-electric.png';
import ibadanLogo from '../assets/logos/ibadan-electric.png';
import ikejaLogo from '../assets/logos/ikeja-electric.png';
import josLogo from '../assets/logos/jos-electric.png';
import kadunaLogo from '../assets/logos/kaduna-electric.png';
import kanoLogo from '../assets/logos/kano-electric.png';
import portharcourtLogo from '../assets/logos/portharcourt-electric.png';
import yolaLogo from '../assets/logos/yola-electric.png';

export const CABLE_LOGOS = {
  gotv: gotvLogo,
  dstv: dstvLogo,
  startimes: startimesLogo,
  showmax: showmaxLogo,
};

export function cableLogo(value) {
  const v = String(value || '').toLowerCase();
  if (v.includes('gotv')) return gotvLogo;
  if (v.includes('dstv')) return dstvLogo;
  if (v.includes('star')) return startimesLogo;
  if (v.includes('show')) return showmaxLogo;
  return CABLE_LOGOS[v] || null;
}

const DISCO_LOGOS = [
  ['abaelectric', abaLogo],
  ['abapower', abaLogo],
  ['abuja', abujaLogo],
  ['benin', beninLogo],
  ['eko', ekoLogo],
  ['enugu', enuguLogo],
  ['ibadan', ibadanLogo],
  ['ikeja', ikejaLogo],
  ['jos', josLogo],
  ['kaduna', kadunaLogo],
  ['kano', kanoLogo],
  ['portharcourt', portharcourtLogo],
  ['yola', yolaLogo],
];

const norm = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function discoLogo(value) {
  const key = norm(value);
  if (!key) return null;
  const direct = DISCO_LOGOS.find(([name]) => key === name);
  if (direct) return direct[1];
  const partial = DISCO_LOGOS.find(([name]) => key.startsWith(name) || key.includes(name));
  return partial ? partial[1] : null;
}
