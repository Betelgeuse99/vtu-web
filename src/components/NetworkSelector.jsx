import React from 'react';
import mtnLogo from '../assets/logos/mtn.png';
import airtelLogo from '../assets/logos/airtel.png';
import gloLogo from '../assets/logos/glo.png';
import nineMobileLogo from '../assets/logos/9mobile.png';

const NETWORKS = [
  { id: 1, slug: 'mtn', name: 'MTN', color: '#FFCC00', textColor: '#0A192F', logo: mtnLogo },
  { id: 2, slug: 'airtel', name: 'AIRTEL', color: '#E50914', textColor: '#FFF', logo: airtelLogo },
  { id: 3, slug: 'glo', name: 'GLO', color: '#28A745', textColor: '#FFF', logo: gloLogo },
  { id: 4, slug: '9mobile', name: '9MOBILE', color: '#006837', textColor: '#FFF', logo: nineMobileLogo },
];

export default function NetworkSelector({ selected, onSelect, height = 'h-[60px]' }) {
  const compact = height === 'h-[60px]';
  return (
    <div className="grid grid-cols-4 gap-3">
      {NETWORKS.map((net) => (
        <button
          key={net.id}
          type="button"
          onClick={() => onSelect(net)}
          aria-label={net.name}
          aria-pressed={selected?.id === net.id}
          className={`${height} rounded-xl flex flex-col items-center justify-center border-2 transition-all ${
            selected?.id === net.id
              ? 'border-[#D4AF37] bg-white shadow-md'
              : 'border-gray-200 bg-white'
          }`}
        >
          <img
            src={net.logo}
            alt={`${net.name} logo`}
            className={`${compact ? 'w-10 h-10' : 'w-12 h-12'} rounded-lg object-contain`}
            draggable={false}
          />
          {!compact && (
            <span className={`text-[11px] font-bold mt-0.5 ${selected?.id === net.id ? 'text-[#D4AF37]' : 'text-gray-500'}`}>{net.name}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export { NETWORKS };
