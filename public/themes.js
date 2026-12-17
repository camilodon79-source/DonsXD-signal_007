const svg = (body, cls = '', box = '0 0 48 48') => `<svg class="${cls}" viewBox="${box}" fill="none" stroke="currentColor" stroke-width="2.5">${body}</svg>`;
const CANDLES = '<path d="M0 50H200M0 100H200M0 150H200" opacity=".15" stroke-width="1"/>' + [[20,120,100,90,130],[42,100,110,95,118],[64,110,85,80,115],[86,85,95,78,100],[108,95,70,62,100],[130,70,78,60,86],[152,78,55,48,84],[174,55,40,30,60]].map(([x, o, c, h, l]) => { const k = c < o ? '#2ee6a6' : '#ff5468'; return `<path d="M${x} ${h}V${l}" stroke="${k}"/><rect x="${x - 6}" y="${Math.min(o, c)}" width="12" height="${Math.abs(o - c)}" fill="${k}" stroke="none"/>`; }).join('') + '<path class="tline" d="M0 40H200" stroke="#26c6da" stroke-width="1.5"/>';
const THEMES = {
  agent: {
    nom: 'Agent secret', logo: 'bond-logo.png', fond: 'bond-logo.png', tabs: ['Mission', 'Radar', 'Archives', 'QG'], titles: ['Mission', 'Radar', 'Archives', 'QG'],
    cible: 'Cible', go: 'Lancer la mission', on: 'Activer le radar', off: 'Stopper le radar', win: 'Gagnée', lose: 'Perdue', ordre: 'Ordre de mission, confidentiel',
    icon: svg('<path d="M24 3 43 10v14c0 11-8 18-19 22C13 42 5 35 5 24V10z"/><rect x="14" y="21" width="20" height="16" rx="2"/><path d="M18 21v-4a6 6 0 0 1 12 0v4"/><path fill="currentColor" stroke="none" d="m24 23 2 4h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z"/>'),
    visual: svg([20, 40, 60, 80, 95].map(r => `<circle cx="100" cy="100" r="${r}" opacity=".35" stroke-width="1"/>`).join('') + '<path d="M0 100H200M100 0V200" opacity=".3" stroke-width="1"/><path class="sweep" d="M100 100V5A95 95 0 0 1 182 52Z" fill="#cc203877" stroke="none"/><circle cx="138" cy="62" r="6" stroke="#3ee29a"/>', 'visual', '0 0 200 200')
  },
  foot: {
    nom: 'Foot blaugrana', logo: 'barca-logo.png', fonds: ['barca-logo.png', 'messi.png', 'yamal.png', 'lewandowski.png', 'barca-logo.png'], tabs: ['Match', 'Direct', 'Palmarès', 'Vestiaire'], titles: ['Coup d’envoi', 'En direct', 'Palmarès', 'Vestiaire'],
    cible: 'Adversaire', go: 'Tirer au but', on: 'Donner le coup d’envoi', off: 'Siffler la fin', win: 'But', lose: 'Raté', ordre: '',
    icon: svg('<circle cx="24" cy="24" r="20"/><path d="m24 15 9 6-3 10H18l-3-10zM24 4v11M43 18l-10 3M36 41l-6-10M12 41l6-10M5 18l10 3"/>'),
    visual: svg('<rect width="320" height="200" rx="10" fill="#0e5c33" stroke="none"/><g stroke="#fff8" stroke-width="2"><path d="M12 12h296v176H12zM160 12v176M12 58h46v80H12M308 58h-46v80h46"/><circle cx="160" cy="100" r="34"/></g><path d="m68 148 60-38 48 18 68-60" stroke="#ffc933" stroke-width="4" stroke-dasharray="8 6"/><circle class="ball" cx="244" cy="68" r="10" fill="#ffc933" stroke="none"/>', 'visual', '0 0 320 200')
  }
  ,trading: {
    nom: 'Trading', tabs: ['Terminal', 'Scanner', 'Journal', 'Réglages'], titles: ['Terminal', 'Scanner', 'Journal', 'Réglages'],
    cible: 'Actif', go: 'Analyser le marché', on: 'Lancer le scanner', off: 'Arrêter le scanner', win: 'Gagné', lose: 'Perdu', ordre: 'Ordre d’exécution',
    icon: svg('<path d="M14 6v36M34 10v32"/><rect x="9" y="14" width="10" height="18" rx="1"/><rect x="29" y="18" width="10" height="16" rx="1"/>'),
    visual: svg(CANDLES, 'visual', '0 0 200 200')
  }
};
