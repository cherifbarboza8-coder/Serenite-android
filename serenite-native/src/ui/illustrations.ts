// Illustrations originales de Sérénité (SVG), affichées avec SvgXml.

export const NIGHT_WALK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 250">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0E2723"/><stop offset="1" stop-color="#1E5B54"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFE7A3" stop-opacity="0.9"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="phoneGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#A8DCC8" stop-opacity="0.85"/><stop offset="1" stop-color="#A8DCC8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="340" height="250" rx="28" fill="url(#sky)"/>
  <g fill="#fff">
    <circle cx="40" cy="38" r="1.6" opacity=".8"/><circle cx="92" cy="24" r="1.2" opacity=".6"/>
    <circle cx="150" cy="44" r="1.4" opacity=".7"/><circle cx="196" cy="20" r="1.1" opacity=".5"/>
    <circle cx="300" cy="64" r="1.3" opacity=".6"/><circle cx="118" cy="70" r="1" opacity=".5"/>
  </g>
  <circle cx="268" cy="52" r="40" fill="url(#glow)"/>
  <mask id="moon"><rect width="340" height="250" fill="#fff"/><circle cx="277" cy="45" r="14" fill="#000"/></mask>
  <circle cx="268" cy="52" r="17" fill="#FFE7A3" mask="url(#moon)"/>
  <g fill="#143B36">
    <rect x="0" y="120" width="44" height="90"/><rect x="40" y="96" width="34" height="114"/>
    <rect x="70" y="132" width="40" height="78"/><rect x="196" y="110" width="38" height="100"/>
    <rect x="230" y="138" width="46" height="72"/><rect x="272" y="104" width="68" height="106"/>
  </g>
  <g fill="#FFD27A">
    <rect x="48" y="108" width="6" height="8" rx="1"/><rect x="60" y="124" width="6" height="8" rx="1"/>
    <rect x="12" y="134" width="6" height="8" rx="1" opacity=".7"/><rect x="206" y="122" width="6" height="8" rx="1"/>
    <rect x="218" y="140" width="6" height="8" rx="1" opacity=".7"/><rect x="286" y="118" width="6" height="8" rx="1"/>
    <rect x="300" y="134" width="6" height="8" rx="1" opacity=".6"/><rect x="82" y="146" width="6" height="8" rx="1" opacity=".8"/>
  </g>
  <path d="M0 210 H340 V222 Q340 250 312 250 H28 Q0 250 0 222 Z" fill="#0B2421"/>
  <path d="M74 214 C130 196 170 230 228 206 S290 196 300 186" fill="none" stroke="#A8DCC8" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 11"/>
  <g transform="translate(276 146)">
    <path d="M0 22 L26 2 L52 22 V52 H0 Z" fill="#F7F3EC"/>
    <path d="M-4 24 L26 0 L56 24" fill="none" stroke="#E0784F" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="19" y="32" width="14" height="20" rx="3" fill="#1E5B54"/>
    <rect x="6" y="28" width="9" height="9" rx="2" fill="#FFD27A"/>
  </g>
  <g transform="translate(286 108)">
    <path d="M14 28 C4 20 0 14 0 9 A7 7 0 0 1 14 6 A7 7 0 0 1 28 9 C28 14 24 20 14 28 Z" fill="#E0784F"/>
  </g>
  <circle cx="86" cy="176" r="26" fill="url(#phoneGlow)"/>
  <g transform="translate(58 128)">
    <circle cx="20" cy="10" r="10" fill="#F2C6A0"/>
    <path d="M9 7 Q20 -4 31 7 Q30 2 20 0 Q10 2 9 7 Z" fill="#2B1B14"/>
    <path d="M6 30 Q20 20 34 30 L36 66 H4 Z" fill="#E0784F"/>
    <rect x="8" y="64" width="9" height="24" rx="4" fill="#16302C"/>
    <rect x="23" y="64" width="9" height="24" rx="4" fill="#16302C"/>
    <rect x="24" y="40" width="9" height="15" rx="2.5" fill="#F1FBF6"/>
    <path d="M33 46 Q38 48 36 54" fill="none" stroke="#F2C6A0" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;

export const SHARE_LINK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150">
  <rect width="300" height="150" rx="24" fill="#DCEBE4"/>
  <path d="M86 70 Q150 10 214 70" fill="none" stroke="#1E5B54" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>
  <g transform="translate(46 44)">
    <rect width="54" height="92" rx="12" fill="#123E39"/>
    <rect x="5" y="9" width="44" height="74" rx="7" fill="#F8FAFB"/>
    <path d="M27 26 a11 11 0 0 1 11 11 c0 8 -11 18 -11 18 s-11 -10 -11 -18 a11 11 0 0 1 11 -11 z" fill="#E0784F"/>
    <circle cx="27" cy="37" r="4" fill="#fff"/>
    <rect x="12" y="64" width="30" height="7" rx="3.5" fill="#1E5B54"/>
  </g>
  <g transform="translate(200 44)">
    <rect width="54" height="92" rx="12" fill="#123E39"/>
    <clipPath id="scr"><rect x="5" y="9" width="44" height="74" rx="7"/></clipPath>
    <rect x="5" y="9" width="44" height="74" rx="7" fill="#E3F0EA"/>
    <g clip-path="url(#scr)"><path d="M0 50 L22 34 L36 54 L56 38" fill="none" stroke="#fff" stroke-width="5"/>
    <path d="M12 74 C20 62 30 66 36 52" fill="none" stroke="#1E5B54" stroke-width="3" stroke-linecap="round"/></g>
    <circle cx="36" cy="52" r="5.5" fill="#1E5B54" stroke="#fff" stroke-width="2.5"/>
  </g>
  <g transform="translate(136 20)">
    <circle cx="14" cy="14" r="17" fill="#fff"/>
    <path d="M14 24 C6 18 3 13 3 9.5 A5.5 5.5 0 0 1 14 7 A5.5 5.5 0 0 1 25 9.5 C25 13 22 18 14 24 Z" fill="#E0784F"/>
  </g>
</svg>`;

export const SAFE_HOME = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150">
  <rect width="300" height="150" rx="24" fill="#E3F6EE"/>
  <g fill="#22A06B" opacity=".35">
    <circle cx="52" cy="40" r="4"/><circle cx="250" cy="34" r="5"/><circle cx="72" cy="112" r="3"/><circle cx="236" cy="108" r="4"/>
  </g>
  <g transform="translate(112 34)">
    <path d="M0 40 L38 8 L76 40 V96 H0 Z" fill="#fff"/>
    <path d="M-6 42 L38 4 L82 42" fill="none" stroke="#1E5B54" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="28" y="60" width="20" height="36" rx="4" fill="#1E5B54"/>
    <rect x="9" y="52" width="13" height="13" rx="3" fill="#FFD27A"/>
  </g>
  <g transform="translate(176 70)">
    <circle cx="20" cy="20" r="20" fill="#22A06B"/>
    <path d="M11 20 L18 27 L30 14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

export const REPORT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 120">
  <rect width="300" height="120" rx="24" fill="#F7EBD6"/>
  <path d="M40 92 C90 70 120 98 170 80 S250 60 266 70" fill="none" stroke="#E9C48C" stroke-width="10" stroke-linecap="round"/>
  <g transform="translate(128 18)">
    <path d="M22 0 a22 22 0 0 1 22 22 c0 16 -22 38 -22 38 s-22 -22 -22 -38 a22 22 0 0 1 22 -22 z" fill="#E0784F"/>
    <rect x="19.5" y="10" width="5" height="15" rx="2.5" fill="#fff"/>
    <circle cx="22" cy="31" r="3" fill="#fff"/>
  </g>
  <g fill="#fff" opacity=".9"><circle cx="70" cy="34" r="6"/><circle cx="232" cy="30" r="8"/></g>
</svg>`;

export const ENSEMBLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 220">
  <defs>
    <linearGradient id="nuit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E2723"/><stop offset="1" stop-color="#1E5B54"/></linearGradient>
    <linearGradient id="vitre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4D6"/><stop offset="1" stop-color="#F7E2B0"/></linearGradient>
  </defs>
  <rect width="340" height="220" rx="28" fill="url(#nuit)"/>
  <g fill="#fff"><circle cx="34" cy="30" r="1.4" opacity=".7"/><circle cx="300" cy="26" r="1.2" opacity=".6"/><circle cx="250" cy="44" r="1" opacity=".5"/><circle cx="90" cy="20" r="1.1" opacity=".6"/></g>
  <rect x="22" y="58" width="296" height="118" rx="22" fill="#F6F4EE"/>
  <rect x="22" y="58" width="296" height="20" rx="10" fill="#C98A2B"/>
  <rect x="40" y="90" width="260" height="66" rx="12" fill="url(#vitre)"/>
  <g transform="translate(70 96)">
    <path d="M4 14 Q18 -8 32 14 Q33 32 27 36 L9 36 Q3 32 4 14 Z" fill="#2B1B14"/><circle cx="18" cy="16" r="10" fill="#8A5A3B"/><path d="M8 12 Q18 2 28 12 Q22 8 18 8 Q12 8 8 12 Z" fill="#2B1B14"/>
    <path d="M0 60 Q18 30 36 60 Z" fill="#1E5B54"/>
  </g>
  <g transform="translate(150 92)">
    <circle cx="20" cy="16" r="12" fill="#F2C6A0"/><path d="M6 14 Q20 -4 34 14 L34 22 Q30 8 20 8 Q10 8 6 22 Z" fill="#C98A2B"/>
    <path d="M0 64 Q20 32 40 64 Z" fill="#E0784F"/>
  </g>
  <g transform="translate(232 96)">
    <path d="M5 12 Q18 -4 31 12 Q35 28 29 32 L7 32 Q1 28 5 12 Z" fill="#15201E"/><circle cx="18" cy="16" r="10" fill="#D9A27C"/><path d="M8 13 Q18 2 28 13 Q22 9 18 9 Q12 9 8 13 Z" fill="#15201E"/>
    <path d="M0 60 Q18 30 36 60 Z" fill="#123E39"/>
  </g>
  <g transform="translate(198 86)">
    <path d="M10 18 C3 13 0 9 0 6 A4.5 4.5 0 0 1 10 4 A4.5 4.5 0 0 1 20 6 C20 9 17 13 10 18 Z" fill="#E0784F"/>
  </g>
  <rect x="22" y="176" width="296" height="8" rx="4" fill="#0B2421"/>
  <circle cx="80" cy="190" r="10" fill="#0B2421"/><circle cx="260" cy="190" r="10" fill="#0B2421"/>
</svg>`;
