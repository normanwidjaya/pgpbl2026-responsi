// Generator ilustrasi kepala poster Spatiora.
// Tema: bumi yang dipeluk dua tangan, bunga liar, dedaunan, dan padang rumput —
// diadaptasi dari referensi kartu lingkungan bernuansa hijau pastel.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const W = 1123, H = 640;
const out = [];

const leafPath = 'M0 0 C-34 -22 -47 -58 0 -100 C47 -58 34 -22 0 0Z';
const leaf = ({x=0,y=0,a=0,len=60,w=28,fill='#6BC878',vein='rgba(255,255,255,.34)',veinW=1.8}) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${(w/100).toFixed(3)} ${(len/100).toFixed(3)})"><path d="${leafPath}" fill="${fill}"/><path d="M0 -4 Q2 -50 0 -93" fill="none" stroke="${vein}" stroke-width="${veinW}" vector-effect="non-scaling-stroke" stroke-linecap="round"/></g>`;

function bez(p0, c, p1, t) {
  const u = 1 - t;
  return [u*u*p0[0]+2*u*t*c[0]+t*t*p1[0], u*u*p0[1]+2*u*t*c[1]+t*t*p1[1]];
}
function bezTangent(p0, c, p1, t) {
  return [2*(1-t)*(c[0]-p0[0])+2*t*(p1[0]-c[0]), 2*(1-t)*(c[1]-p0[1])+2*t*(p1[1]-c[1])];
}
function frond({p0,c,p1,n=7,baseLen=42,tipScale=.7,spread=48,palette,start=.14,end=.94,stem='#247D59',width=44}) {
  let s = `<path d="M${p0[0]} ${p0[1]} Q${c[0]} ${c[1]} ${p1[0]} ${p1[1]}" fill="none" stroke="${stem}" stroke-width="3.4" stroke-linecap="round"/>`;
  for (let i=0;i<n;i++) {
    const t = start + (end-start)*i/(n-1);
    const [x,y] = bez(p0,c,p1,t-0.035);
    const [dx,dy] = bezTangent(p0,c,p1,t);
    const base = Math.atan2(dx,-dy)*180/Math.PI;
    const taper = Math.sin(Math.PI*(0.12+0.80*t));
    for (const side of [-1,1]) {
      const len = baseLen*(0.50+0.55*taper)*(i===n-1?tipScale:1);
      const angle = base + side*spread*(0.75+0.28*(1-t));
      s += leaf({x:+x.toFixed(1),y:+y.toFixed(1),a:+angle.toFixed(1),len:+len.toFixed(1),w:+(len*width/100).toFixed(1),fill:palette[(i+(side===1?1:0))%palette.length],vein:'rgba(255,255,255,.27)',veinW:1.3});
    }
  }
  return s;
}

// ── Dedaunan sudut kiri atas ────────────────────────────────────────────────
let leftLeaves = '';
// Daun lebar hijau muda yang masuk dari sudut
leftLeaves += leaf({x:2,y:115,len:151,w:82,a:35,fill:'#67BD70'});
leftLeaves += leaf({x:-4,y:104,len:134,w:64,a:-5,fill:'#2C9668'});
leftLeaves += leaf({x:-6,y:78,len:127,w:70,a:-41,fill:'#22815F'});
// Daun gelap menjuntai dekat tepi
leftLeaves += leaf({x:-8,y:48,len:123,w:57,a:124,fill:'#1C795B'});
// Dua tangkai daun majemuk
leftLeaves += frond({p0:[-10,80],c:[25,25],p1:[139,53],n:7,baseLen:45,tipScale:.72,spread:46,palette:['#2A9367','#3BA873','#23845F'],stem:'#1F805D'});
leftLeaves += frond({p0:[-12,28],c:[34,-8],p1:[174,26],n:8,baseLen:45,tipScale:.68,spread:44,palette:['#9AD36B','#B2DD79','#83C967'],stem:'#66B964'});
// Daun kecil isian
leftLeaves += leaf({x:126,y:5,len:40,w:21,a:64,fill:'#86CC69'});
leftLeaves += leaf({x:151,y:32,len:34,w:17,a:82,fill:'#A4D872'});

// ── Awan hangat di belakang bumi ─────────────────────────────────────────────
const clouds = `
<g fill="#FFF1C5" opacity=".9">
  <g>
    <ellipse cx="166" cy="300" rx="84" ry="22"/>
    <circle cx="124" cy="290" r="29"/><circle cx="167" cy="279" r="36"/><circle cx="211" cy="294" r="26"/>
  </g>
  <g>
    <ellipse cx="939" cy="288" rx="92" ry="23"/>
    <circle cx="895" cy="278" r="34"/><circle cx="944" cy="266" r="38"/><circle cx="987" cy="282" r="24"/>
  </g>
</g>`;

// ── Tangan kiri (dicerminkan untuk tangan kanan) ────────────────────────────
const skinGrad = `<linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD5BA"/><stop offset=".55" stop-color="#F8BFA0"/><stop offset="1" stop-color="#F1AD8C"/></linearGradient>`;
const finger = (bx,by,angle,len,w,fill='url(#skin)') => `<rect x="${-w/2}" y="${-len}" width="${w}" height="${len+24}" rx="${w/2}" fill="${fill}" stroke="#EBA581" stroke-width="1.3" transform="translate(${bx} ${by}) rotate(${angle})"/>`;
let leftHand = '';
// lengan bawah, masuk dari arah bawah poster
leftHand += `<path d="M286 650 C280 610 282 570 293 525 C300 495 340 480 389 493 C406 500 401 532 397 559 L382 650 Z" fill="url(#skin)" stroke="#EBA581" stroke-width="1.3"/>`;
// jari dari sisi luar ke dalam
leftHand += finger(283,471,-23,102,31);
leftHand += finger(309,438,-13,134,34);
leftHand += finger(340,430,-3,143,36);
leftHand += finger(377,447,8,132,34);
// telapak
leftHand += `<path d="M298 500 C286 461 299 421 333 405 C366 389 396 408 407 447 C418 484 406 524 375 545 C345 565 309 545 298 500Z" fill="url(#skin)" stroke="#EBA581" stroke-width="1.3"/>`;
// ibu jari yang melingkupi bola dari bawah
leftHand += `<path d="M380 499 C396 485 419 482 443 490 C459 496 466 512 456 525 C445 538 417 540 388 532 C371 527 369 510 380 499Z" fill="url(#skin)" stroke="#EBA581" stroke-width="1.3"/>`;
// garis telapak tipis
leftHand += `<path d="M319 477 C331 496 346 513 368 522 M339 435 C345 457 354 475 368 489 M383 489 C377 496 375 505 377 512" fill="none" stroke="#E59A78" stroke-width="1.7" opacity=".6" stroke-linecap="round"/>`;

// ── Bunga kuning di kiri dan kanan ──────────────────────────────────────────
function petals(color, edge) {
  let s='';
  for(let i=0;i<5;i++){
    s += `<ellipse cx="0" cy="-19" rx="13.5" ry="22" fill="${i%2?color:edge}" transform="rotate(${i*72})"/>`;
  }
  s += `<circle r="11" fill="#F2A62B"/><circle r="6.6" fill="#FFD05C"/><circle cx="-2.2" cy="-2" r="2.1" fill="#D98A19"/><circle cx="2.6" cy="1.2" r="1.8" fill="#D98A19"/><circle cx="1.8" cy="-3.2" r="1.4" fill="#D98A19"/>`;
  return s;
}
let flowers = '';
flowers += `<g stroke-linecap="round" fill="none">
  <path d="M262 569 C255 518 232 471 209 421 C198 395 211 371 214 349" stroke="#24875B" stroke-width="5"/>
  <path d="M215 402 C240 389 252 365 247 343 C224 355 211 377 215 402Z" fill="#3E9F69" stroke="none"/>
  <path d="M228 457 C198 448 174 425 173 399 C203 407 224 427 228 457Z" fill="#5CB878" stroke="none"/>
  <path d="M242 512 C274 500 295 473 296 446 C266 458 246 481 242 512Z" fill="#3A9B67" stroke="none"/>
  <path d="M235 448 C224 426 201 402 183 388" stroke="#78C789" stroke-width="1.6" opacity=".68"/>
  <path d="M258 532 C268 506 282 487 294 467" stroke="#78C789" stroke-width="1.6" opacity=".68"/>
</g>`;
flowers += `<g transform="translate(214 330) rotate(-7)">${petals('#FFD247','#F8B933')}</g>`;
// sulur kecil dan kuncup di dekat bunga kiri
flowers += `<g stroke="#2C9464" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M245 380 C249 362 249 347 238 333"/><path d="M252 380 C264 371 272 357 273 345"/></g>`;
flowers += `<g transform="translate(238 331)"><ellipse cx="0" cy="-8" rx="6" ry="11" fill="#FFD04A"/><ellipse cx="6" cy="1" rx="6" ry="11" fill="#F6B839" transform="rotate(65 6 1)"/></g>`;
flowers += `<g transform="translate(273 345)"><ellipse cx="0" cy="-7" rx="5" ry="9" fill="#FFD86A"/><ellipse cx="-5" cy="1" rx="5" ry="9" fill="#F8BC3A" transform="rotate(-58 -5 1)"/></g>`;

// ── Perbukitan dan rerumputan ───────────────────────────────────────────────
const hills = `
<g>
  <!-- bukit jauh di kiri dan kanan -->
  <path d="M0 426 C44 416 83 448 123 493 C165 540 196 581 232 640 L0 640Z" fill="#2F9873"/>
  <path d="M0 462 C48 451 89 493 133 548 C158 580 178 606 194 640 L0 640Z" fill="#278C6C"/>
  <path d="M0 503 C42 495 82 524 118 570 C128 583 137 597 148 640 L0 640Z" fill="#5DB77D" opacity=".8"/>
  <path d="M1123 426 C1079 416 1040 448 1000 493 C958 540 927 581 891 640 L1123 640Z" fill="#2F9873"/>
  <path d="M1123 462 C1075 451 1034 493 990 548 C965 580 945 606 929 640 L1123 640Z" fill="#278C6C"/>
  <path d="M1123 503 C1081 495 1041 524 1005 570 C995 583 986 597 975 640 L1123 640Z" fill="#5DB77D" opacity=".8"/>
  <!-- padang rumput bergelombang -->
  <path d="M0 569 C95 532 175 551 270 579 C360 606 442 616 560 603 C685 590 780 565 885 558 C985 548 1060 556 1123 577 L1123 650 L0 650Z" fill="#9CD36D"/>
  <path d="M0 594 C128 564 213 595 309 609 C431 627 529 623 627 613 C757 599 876 589 983 594 C1044 596 1091 589 1133 584 L1133 650 L0 650Z" fill="#B1DD7D"/>
  <!-- semak bergelombang di sudut kiri -->
  <g fill="#2A936C">
    <path d="M0 651 L0 600 C16 584 28 561 48 557 C69 550 83 570 97 578 C114 559 137 554 154 571 C171 587 171 608 192 617 C207 623 218 636 225 651Z"/>
    <path d="M0 651 L0 617 C17 607 30 593 47 596 C63 595 78 609 94 617 C112 607 134 608 148 626 C158 639 168 646 176 651Z" fill="#48AA77"/>
    <path d="M0 651 L0 628 C12 618 31 620 45 629 C55 623 67 623 78 635 C86 640 94 646 100 651Z" fill="#70C489"/>
  </g>
  <!-- semak kanan -->
  <g fill="#2A936C">
    <path d="M1123 651 L1123 603 C1108 587 1097 575 1081 568 C1059 559 1046 572 1033 580 C1018 563 994 555 974 570 C953 584 942 601 918 610 C896 619 880 632 868 651Z"/>
    <path d="M1123 651 L1123 620 C1106 609 1092 600 1074 599 C1057 598 1045 607 1031 616 C1014 607 992 609 977 624 C965 635 952 645 944 651Z" fill="#48AA77"/>
    <path d="M1123 651 L1123 632 C1110 622 1094 620 1078 628 C1066 620 1052 624 1041 635 C1033 640 1028 645 1022 651Z" fill="#70C489"/>
  </g>
</g>`;

// ── Titik-titik bunga rumput hangat ──────────────────────────────────────────
let specks = '';
const speckPos = [[94,594],[132,610],[178,602],[221,618],[312,613],[354,625],[455,624],[482,605],[628,605],[678,598],[786,581],[839,588],[915,605],[980,611],[1024,620],[1058,606]];
const speckCols = ['#F7C34D','#F2A451','#FFE17C','#E98C6A'];
speckPos.forEach((p,i)=>{ specks += `<circle cx="${p[0]}" cy="${p[1]}" r="${i%3===0?3.1:2.2}" fill="${speckCols[i%4]}"/>`; });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>${skinGrad}</defs>
<g id="foliage">
  <g id="leaves-kiri">${leftLeaves}</g>
  <g id="leaves-kanan" transform="translate(${W} 0) scale(-1 1)">
    ${leftLeaves}
  </g>
</g>
${clouds}
${hills}
<g id="tangan-kiri" transform="translate(-52 0)">${leftHand}</g>
<g id="tangan-kanan" transform="translate(${W + 52} 0) scale(-1 1)">${leftHand}</g>
<g id="bunga-kiri" transform="translate(-60 0)">${flowers}</g>
<g id="bunga-kanan" transform="translate(${W + 60} 0) scale(-1 1)">${flowers}</g>
${specks}
</svg>`;
fs.writeFileSync(path.join(here, 'assets', 'hero-art.svg'), svg);
console.log('Wrote assets/hero-art.svg', svg.length, 'chars');
