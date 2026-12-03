import type { SVGProps } from "react";

type MinergoMascotProps = SVGProps<SVGSVGElement> & { label?: string };

/** Self-contained 3D-style Minergo safety mascot; no external image asset required. */
export function MinergoMascot({ label = "Maskot Minergo", ...props }: MinergoMascotProps) {
  return (
    <svg viewBox="0 0 300 390" role="img" aria-label={label} xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="suit" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ff6666"/><stop offset=".42" stopColor="#d71920"/><stop offset="1" stopColor="#8f1018"/></linearGradient>
        <linearGradient id="helmet" x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#fff"/><stop offset=".55" stopColor="#e9edf4"/><stop offset="1" stopColor="#aeb8c8"/></linearGradient>
        <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffd8b4"/><stop offset=".6" stopColor="#f1ae7c"/><stop offset="1" stopColor="#c97950"/></linearGradient>
        <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#52647c"/><stop offset="1" stopColor="#172538"/></linearGradient>
        <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <ellipse cx="150" cy="372" rx="102" ry="12" fill="#0b1830" opacity=".22" filter="url(#shadow)"/>
      {/* torso */}
      <path d="M65 218 Q72 191 112 185 L188 185 Q228 192 238 224 L263 345 Q266 361 249 364 L51 364 Q34 360 38 344Z" fill="url(#suit)" stroke="#8f1018" strokeWidth="4"/>
      <path d="M72 239 L228 239 L235 260 L65 260Z" fill="#dce5ef" stroke="#9aa8b9" strokeWidth="3"/>
      <path d="M52 322 L248 322 L253 340 L47 340Z" fill="#dce5ef" stroke="#9aa8b9" strokeWidth="3"/>
      <path d="M145 202 L155 202 L162 361 L138 361Z" fill="#a7131a" opacity=".65"/>
      <path d="M91 278 Q110 268 126 280 L126 311 L88 311Z" fill="#9e151b" stroke="#7e1016" strokeWidth="3"/>
      <path d="M174 278 Q192 268 211 280 L212 311 L174 311Z" fill="#9e151b" stroke="#7e1016" strokeWidth="3"/>
      <path d="M72 218 L101 218 L106 228 L68 228Z M199 218 L230 218 L234 228 L195 228Z" fill="#f3f6fa" opacity=".9"/>
      {/* neck and face */}
      <path d="M127 174 L173 174 L178 206 Q151 226 122 205Z" fill="url(#skin)"/>
      <path d="M94 98 Q98 44 151 42 Q208 44 207 104 L199 159 Q190 193 151 198 Q111 193 101 159Z" fill="url(#skin)" stroke="#b76f4d" strokeWidth="3"/>
      <path d="M98 111 Q90 71 119 53 Q145 31 180 49 Q207 62 205 111 Q185 91 165 83 Q136 103 98 111Z" fill="#202b3c"/>
      <path d="M107 121 Q121 110 137 120" fill="none" stroke="#563729" strokeWidth="6" strokeLinecap="round"/>
      <path d="M164 120 Q180 110 194 121" fill="none" stroke="#563729" strokeWidth="6" strokeLinecap="round"/>
      <ellipse cx="126" cy="139" rx="10" ry="14" fill="#fff"/><ellipse cx="176" cy="139" rx="10" ry="14" fill="#fff"/>
      <ellipse cx="128" cy="141" rx="5" ry="8" fill="#27364b"/><ellipse cx="174" cy="141" rx="5" ry="8" fill="#27364b"/>
      <circle cx="130" cy="138" r="2.5" fill="#fff"/><circle cx="176" cy="138" r="2.5" fill="#fff"/>
      <path d="M149 142 Q143 158 151 159" fill="none" stroke="#bd7955" strokeWidth="3" strokeLinecap="round"/>
      <path d="M132 173 Q151 185 171 171 Q163 192 145 188 Q136 185 132 173Z" fill="#8e3d37"/>
      <path d="M137 174 Q152 180 167 173" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
      {/* helmet */}
      <path d="M78 101 Q79 27 151 20 Q223 27 224 101 L213 115 Q151 99 88 115Z" fill="url(#helmet)" stroke="#8794a8" strokeWidth="4"/>
      <path d="M88 90 Q151 65 214 90" fill="none" stroke="#d0d8e5" strokeWidth="7"/>
      <path d="M68 105 Q151 91 234 105 Q242 108 236 120 Q151 143 65 120 Q58 112 68 105Z" fill="#f5f7fb" stroke="#aab5c5" strokeWidth="4"/>
      <path d="M128 48 L151 36 L174 48 L174 66 L151 79 L128 66Z" fill="#d71920"/>
      <path d="M143 52 L151 48 L160 52 L160 62 L151 68 L143 62Z" fill="#fff"/>
      {/* clipboard foreground */}
      <path d="M188 209 Q189 201 198 202 L267 216 Q275 218 273 227 L251 337 Q249 345 241 343 L173 328 Q165 326 167 317Z" fill="url(#board)" stroke="#111e30" strokeWidth="4"/>
      <path d="M208 204 L243 211 L239 224 L204 217Z" fill="#b8c2d1" stroke="#66758a" strokeWidth="3"/>
      <path d="M191 247 L248 258 M187 268 L244 280 M183 290 L238 302" stroke="#e7edf5" strokeWidth="5" strokeLinecap="round" opacity=".8"/>
      <path d="M183 247 L188 253 L198 241 M179 269 L184 275 L194 263 M175 291 L180 297 L190 285" fill="none" stroke="#4ade80" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      {/* arm holding board */}
      <path d="M203 221 Q226 208 239 228 L252 270 Q254 282 241 288 Q228 293 220 280 L202 250Z" fill="url(#skin)" stroke="#b76f4d" strokeWidth="3"/>
      {/* radio */}
      <rect x="65" y="276" width="19" height="52" rx="5" fill="#253449" stroke="#111e30" strokeWidth="3"/>
      <path d="M73 270 L76 254" stroke="#26364c" strokeWidth="4" strokeLinecap="round"/>
      <rect x="69" y="284" width="11" height="10" rx="2" fill="#7dd3fc"/>
      {/* suit highlights */}
      <path d="M52 350 Q150 360 250 350" fill="none" stroke="#ff9292" strokeWidth="5" opacity=".55"/>
    </svg>
  );
}
