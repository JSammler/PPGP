/** Urzędy poza Sejmem: Pałac Prezydencki, kancelaria premiera z korytarzem ministerstw, Parlament Europejski, sala szczytów, urząd marszałkowski i ambasada. Wymiary w metrach. */
import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, type Material } from 'three';
import { Dom, kolorResortu, type Strefa } from './budynki.ts';
import type { Miejsce } from './ludzie.ts';
import { powitanie, stoi, zyrandol, type GoscZagraniczny } from './miejsca.ts';
import { drewno, dywanRomby, flagaPozioma, kamien, litery, marmurZylkowany, mozaika, sztukateria, telebim, wykladzina, zaluzje, zlotaKrata, type Telebim } from './tekstury.ts';
import { amfiteatr, flagi, jasny, mat, obraz, pierscien, polysk } from './wnetrza.ts';

const PI = Math.PI;
const BIALE = { stolarka: 0xf3f1ea, plycina: 0xe2dfd4 };
const bialeDrzwi = (b: Dom): void => { b.stolarka = polysk({ color: BIALE.stolarka, specular: 0x333333 }); b.plycina = polysk({ color: BIALE.plycina, specular: 0x333333 }); };
/** Kinkiet z trzema świecami. `kat`: w którą stronę odstaje od ściany. */
function kinkiet(b: Dom, x: number, y: number, z: number, kat: number): void {
  const [sx, sz] = [Math.sin(kat), Math.cos(kat)];
  for (const s of [-1, 0, 1]) { const [px, pz] = [x + sx * 0.18 + sz * s * 0.13, z + sz * 0.18 - sx * s * 0.13]; b.pret(b.mosiadz, [x, y, z], [px, y + 0.05, pz], 0.012, 5).walec(b.bialy, px, y + 0.05, pz, 0.014, 0.12, 0.014, 6).dodaj(b.lampa, new SphereGeometry(0.028, 7, 6).scale(1, 1.6, 1).translate(px, y + 0.21, pz)); }
}
/** Bukiet na stole. */
function bukiet(b: Dom, x: number, y: number, z: number, barwy: readonly Material[], r = 0.2): void {
  b.walec(b.bialy, x, y, z, r * 0.7, 0.1, r * 0.9, 14);
  for (let i = 0; i < 16; i++) { const [a, q] = [i * 2.4, r * Math.sqrt(i / 16)]; b.dodaj(barwy[i % barwy.length]!, new SphereGeometry(r * 0.24, 7, 6).translate(x + Math.sin(a) * q, y + 0.2 - q * 0.35, z + Math.cos(a) * q)); }
}

// ---------- Pałac Prezydencki ----------

/** Według zdjęć: sień z arkadami i schodami, sala z zielonymi kolumnami, a za nią gabinet z wielkim obrazem i lustrem. Kancelaria obok jest wymyślona. */
/** Dwa ekrany w sali i to, co na nich widać. */
const ekrany = (t: readonly Telebim[]): Material[] => [0, 1].map((i) => { const x = t[i % Math.max(1, t.length)]; return x ? jasny(0xffffff, telebim(x)) : jasny(0x23406a); });
export function palacPrezydencki(tytul: string, gosc: GoscZagraniczny | null = null): Strefa {
  const b = new Dom();
  bialeDrzwi(b);
  const [DOL, H, KOL] = [1.8, 7.2, 4.9];
  const [krem, seledyn, gabinet, zielonySciana, sien, czarny, chodnik, parkiet, romby, bezowy, marmur, fryz, rama, zlotaListwa] = [mat({ color: 0xf5ecd8 }), mat({ map: sztukateria('#e6ece3', '#d6e0d6', H) }), mat({ map: sztukateria('#f6efdc', '#f1e7cb', 4.6) }), mat({ map: sztukateria('#e4e9df', '#d3ddd0', 4.6) }), polysk({ map: kamien('#b7a78e', [0.9, 0.9], 29, true), specular: 0x666055 }), polysk({ color: 0x24282c, specular: 0x8899aa, shininess: 80 }), mat({ map: wykladzina('#a5202f') }), polysk({ map: drewno('#a8743f', 23), specular: 0x55452f }), mat({ map: dywanRomby() }), mat({ map: wykladzina('#d9c9a8') }), polysk({ map: marmurZylkowany('#8fae98', '#3f5f50'), specular: 0x99aa99, shininess: 70 }), polysk({ map: marmurZylkowany('#6d9080', '#2f4a3e', [1.6, 1.6], 83) }), mat({ map: dywanObramowanie() }), b.zloto];
  b.biel.emissive.setHex(0x55534e);
  // Sień na dole
  b.poziom = -DOL;
  b.podloga(sien, -7, 8, 7, 15).sufit(-7, 8, 7, 15, 4.4).podloga(sien, -5.4, 5.4, -2.6, 8);
  b.sciana('x', 8, -7, 7, 4.4, krem, [-4, 0, 4].map((x) => ({ gdzie: x, szer: 2.6, wys: 1.9, rama: krem })), null).sciana('x', 15, -7, 7, 4.4, krem, [{ gdzie: 0, szer: 2.4, wys: 3, zamkniete: true }], null).sciana('z', -7, 8, 15, 4.4, krem, [], null).sciana('z', 7, 8, 15, 4.4, krem, [], null);
  // Nad arkadami znika nadproże: zostaje półkole
  for (const x of [-4, 0, 4]) b.arkada(krem, x, 1.9, 8.02, 2.6, 0, 0.3);
  for (const x of [-6.2, -2, 2, 6.2]) kinkiet(b, x, 2.5, 8.16, 0);
  b.blok(czarny, -4, 0, 6.8, 2.8, 0.32, 2.4).zderz(-4, 7, 2.8, 2.4).sciana('x', 5.4, -5.4, -2.6, 4.4, b.bialy, [], null).sciana('z', -5.4, 5.4, 8, 4.4, b.bialy, [], null).sciana('z', -2.6, 5.4, 8, 4.4, b.bialy, [], null).sufit(-5.4, 5.4, -2.6, 8, 4.4); bukiet(b, -4, 1.25, 6.2, [b.zielen, mat({ color: 0xe8b7a0 }), b.bialy], 0.34); b.walec(b.bialy, -4, 0.32, 6.2, 0.2, 0.95, 0.24, 18);
  // Stół z księgą i krzesło, jak na zdjęciu
  // Prawy łuk: garderoba dla gości, wieszak i pejzaż
  b.podloga(sien, 2.6, 5.4, 5.4, 8).sciana('x', 5.4, 2.6, 5.4, 4.4, b.bialy, [], null).sciana('z', 5.4, 5.4, 8, 4.4, b.bialy, [], null).sciana('z', 2.6, 5.4, 8, 4.4, b.bialy, [], null).sufit(2.6, 5.4, 5.4, 8, 4.4).obrazek(2, 4, 1.35, 5.56, 0, 1.5).kwiat(3.1, 6, 1.1);
  b.mebel(b.czarny, 5, 0, 8.75, 2.1, 0.78, 0.7).blok(b.papier, 5, 0.78, 8.75, 0.5, 0.04, 0.34).blok(b.czarny, 3.2, 0.42, 8.6, 0.6, 0.08, 0.55).blok(b.czarny, 3.2, 0.42, 8.33, 0.6, 0.85, 0.07).zderz(3.2, 8.6, 0.6, 0.6); for (const s of [-1, 1]) for (const q of [-1, 1]) b.walec(b.czarny, 3.2 + s * 0.26, 0, 8.6 + q * 0.23, 0.025, 0.42, 0.025, 6);
  b.kwiat(-6.4, 14.3, 1.7).kwiat(6.4, 14.3, 1.7).obrazek(1, -6.86, 2.2, 11.5, PI / 2, 2).obrazek(0, 6.86, 2.2, 11.5, -PI / 2, 2);
  for (const x of [-3.6, 3.6]) b.blok(b.lampa, x, 4.36, 11.6, 1.6, 0.05, 1.6);
  // Schody z czerwonym chodnikiem
  b.poziom = 0;
  const N = 12;
  for (let i = 0; i < N; i++) { const z = 8 - (i + 0.5) * 0.3; const h = ((i + 1) * DOL) / N; b.blok(czarny, 0, -DOL, z, 2.8, h, 0.3).blok(chodnik, 0, -DOL + h, z, 1.5, 0.012, 0.31).blok(chodnik, 0, -DOL + h - 0.15, z + 0.152, 1.5, 0.15, 0.01); }
  b.podloga(czarny, -1.4, 3, 1.4, 4.4).blok(chodnik, 0, 0, 3.7, 1.5, 0.012, 1.4).sufit(-1.4, 3, 1.4, 8, 4.4);
  for (const s of [-1, 1]) b.blok(b.bialy, s * 1.45, -DOL, 5.5, 0.14, 4.4 + DOL, 5).zderz(s * 1.45, 5.5, 0.2, 5, true).pret(b.mosiadz, [s * 1.3, -DOL + 0.95, 8], [s * 1.3, 0.95, 4.4], 0.03, 8);
  // Sala z zielonymi kolumnami
  b.podloga(parkiet, -9, -11, 9, 3).blok(rama, 0, 0, -1.9, 16.4, 0.01, 9.2).blok(romby, 0, 0, -1.9, 15.4, 0.018, 8.2).sufit(-9, -11, 9, 3, H);
  b.sciana('x', 3, -9, 9, H, seledyn, [{ gdzie: 0, szer: 2, wys: 3 }], null).sciana('z', -9, -11, 3, H, seledyn, [], null).sciana('z', 9, -11, 3, H, seledyn, [], null).sciana('x', -11, -10.2, 10.2, H, seledyn, [{ gdzie: -3.9, szer: 1.7, wys: 2.9, skrzydla: -1 }, { gdzie: 3.9, szer: 1.7, wys: 2.9, skrzydla: -1 }], null);
  b.blok(b.biel, 0, KOL + 0.05, -9.1, 18, 0.1, 3.9).blok(b.bialy, 0, KOL - 0.25, -7.2, 18, 0.35, 0.7).blok(fryz, 0, KOL + 0.1, -7.2, 18, 0.5, 0.6).blok(b.bialy, 0, KOL + 0.6, -7.15, 18, 0.24, 0.95).blok(b.bialy, 0, 6.55, -7.2, 18, 0.1, 0.28);
  for (let i = 0; i < 44; i++) b.walec(b.bialy, -8.7 + i * 0.405, KOL + 0.84, -7.2, 0.07, 0.86, 0.045, 7);
  for (const x of [-5.9, -2, 2, 5.9]) b.blok(b.bialy, x, 0, -7.2, 0.95, 0.12, 0.95).walec(b.bialy, x, 0.12, -7.2, 0.44, 0.16, 0.4, 22).walec(marmur, x, 0.28, -7.2, 0.35, KOL - 1.05, 0.31, 28).walec(b.bialy, x, KOL - 0.78, -7.2, 0.31, 0.42, 0.5, 22).blok(b.bialy, x, KOL - 0.38, -7.2, 0.95, 0.14, 0.95).zderz(x, -7.2, 0.85, 0.85, true);
  for (const x of [-8.7, -5.9, -2, 2, 5.9, 8.7]) b.blok(marmur, x, 0, -10.83, 0.55, KOL - 0.6, 0.16).blok(b.bialy, x, KOL - 0.6, -10.8, 0.66, 0.4, 0.22);
  for (const x of [-7.3, -3.9, 0, 3.9, 7.3]) { zyrandol(b, x, -9, KOL, 1.35, 0.42); }
  b.obrazek(2, 0, 2.3, -10.84, 0, 1.9); const zielen = mat({ color: 0x7c8a6a }, true); const kotara = mat({ color: 0x6f8a7c });
  for (const x of [-6.8, 6.8]) b.kanapa(zielen, x, -10.3, 0, 2).blok(zlotaListwa, x, 0.1, -9.88, 2, 0.05, 0.03);
  for (const x of [-1, 1]) b.siedzenie('zlote', x, -10.4, 0);
  for (const x of [-3.9, 3.9]) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.walec(kotara, x + s * (1.02 + k * 0.11), 0, -10.72, 0.07, 3.3, 0.055, 8);
  const firana = mat({ color: 0xf3f6f7, emissive: 0x4a4d50, transparent: true, opacity: 0.85 });
  for (const z of [-9, -4.4, -0.4]) { const d = z < -8 ? 1.5 : 2.4; b.naScianie(b.szyba, 8.88, 2.5, z, d, 3.4, -PI / 2).naScianie(firana, 8.8, 2.5, z, d + 0.1, 3.5, -PI / 2).arkada(b.bialy, 8.86, 4.2, z, d * 0.92, -PI / 2, 0.12).blok(kotara, 8.72, 4, z, 0.16, 0.5, d + 0.3).blok(b.zelazo, 8.7, 0, z, 0.34, 0.75, d).blok(b.bialy, 8.68, 0.75, z, 0.42, 0.05, d + 0.1).zderz(8.7, z, 0.5, d); }
  for (const z of [-4.4, -0.4]) b.arkada(b.bialy, -8.86, 3.1, z, 2.2, PI / 2, 0.12).blok(b.stolarka, -8.86, 0, z, 0.1, 3, 1.5).blok(b.plycina, -8.82, 0.3, z, 0.1, 1.1, 1.1).blok(b.plycina, -8.82, 1.7, z, 0.1, 1.1, 1.1).blok(b.zloto, -8.76, 1.05, z + 0.6, 0.05, 0.05, 0.16);
  for (const z of [-2.4, 1.6]) for (const s of [-1, 1]) kinkiet(b, s * 8.86, 2.5, z, (-s * PI) / 2);
  // Stolik, przy którym podpisuje się ustawy
  b.mebel(b.drewno, -6.2, 0, 1, 1.7, 0.78, 0.8).blok(b.papier, -6.2, 0.78, 1, 0.42, 0.02, 0.3).walec(b.zloto, -5.6, 0.78, 1.1, 0.05, 0.12, 0.03, 10).tabliczka(tytul, '#7a1f2b', -6.2, 0.48, 0.58, PI, 1.2); flagi(b, [[-7.6, 0, 2.3, false], [-7, 0, 2.3, false], [-5.4, 0, 2.3, false], [-4.8, 0, 2.3, true]], 2.6, true);
  b.siedzenie('zlote', -6.2, 1.85, PI);
  b.mebel(b.bialy, 5.6, 0, 2.2, 0.5, 1.1, 0.5).dodaj(b.bialy, new SphereGeometry(0.17, 14, 12).scale(1, 1.25, 1).translate(5.6, 1.5, 2.2)).walec(b.bialy, 5.6, 1.1, 2.2, 0.17, 0.25, 0.08, 12);
  // Gabinet prezydencki
  const [GX, GZ, HG] = [10.2, -20, 4.6];
  b.podloga(parkiet, 0, GZ, GX, -11).blok(bezowy, 4.8, 0, -15.6, 8.6, 0.02, 7.6).sufit(0, GZ, GX, -11, HG);
  b.sciana('x', GZ, -10.2, GX, HG, gabinet, [], null).sciana('z', GX, GZ, -11, HG, gabinet, [], null).sciana('z', 0, GZ, -11, HG, gabinet, [], null);
  const { za } = b.biurko(3.4, -17.9, 1, 2.9);
  b.obrazek(2, 3.4, 2.75, GZ + 0.15, 0, 3.4); flagi(b, [[0.8, 0, -19.3, true], [6.1, 0, -19.3, false]], 2.6, true); bukiet(b, 4.5, 0.79, -18.2, [mat({ color: 0xd98a3a }), b.zielen, b.zloto], 0.16);
  b.mebel(b.bialy, 8.2, 0, -19.65, 3.6, 0.85, 0.5).blok(zlotaListwa, 8.2, 0.85, -19.63, 3.7, 0.05, 0.56); for (let i = 0; i < 6; i++) b.walec(b.czarny, 6.8 + i * 0.5, 0.9, -19.6, 0.05, 0.2 + (i % 3) * 0.08, 0.02, 8);
  // Lustro w złotej ramie: odbicie jest namalowane jasnym szkłem
  b.blok(b.zloto, GX - 0.14, 0.15, -15.6, 0.1, 3.7, 2.7).naScianie(polysk({ color: 0xcfd9dc, specular: 0xffffff, shininess: 90 }), GX - 0.2, 2, -15.6, 2.3, 3.3, -PI / 2);
  for (const z of [-17.4, -13.8]) { b.mebel(b.zloto, GX - 0.5, 0, z, 0.5, 0.95, 0.5).walec(b.czarny, GX - 0.5, 0.95, z, 0.12, 0.2, 0.12, 12).walec(b.zloto, GX - 0.5, 1.15, z, 0.05, 0.6, 0.03, 10); kinkiet(b, GX - 0.5, 1.75, z, -PI / 2); }
  b.dodaj(b.drewno, new CylinderGeometry(0.95, 0.95, 0.06, 30).translate(7.4, 0.75, -13.4)).walec(b.drewno, 7.4, 0, -13.4, 0.35, 0.73, 0.14, 16).zderz(7.4, -13.4, 1.7, 1.7); bukiet(b, 7.4, 0.78, -13.4, [b.bialy, mat({ color: 0xe08a3a }), b.zielen, mat({ color: 0xf0d27a })], 0.26);
  const przyStole = [0.4, 1.97, 3.54, 5.11].map((a) => b.siedzenie('zlote', 7.4 + Math.sin(a) * 1.35, -13.4 + Math.cos(a) * 1.35, a + PI));
  for (const s of [-0.6, 0.6]) b.siedzenia.zlote.push(...b.siedzenia.goscie.splice(0, 1).map((m) => ({ ...m, x: 3.4 + s })));
  zyrandol(b, 4.6, -15.6, HG, 1.05, 0.7); b.naScianie(b.szyba, 0.13, 2.4, -14.8, 1.6, 2.8, PI / 2);
  // Kancelaria
  const dywan = mat({ map: wykladzina('#5d7a70') });
  b.podloga(parkiet, -10.2, GZ, 0, -11).blok(dywan, -5, 0, -16, 8, 0.015, 6).sufit(-10.2, GZ, 0, -11, HG).sciana('z', -10.2, GZ, -11, HG, zielonySciana, [], null);
  const biurka = [b.biurko(-7.6, -18, 1, 2), b.biurko(-2.8, -18, 1, 2)];
  const narada = b.stol(-7.2, -13.2, 3, 1.1, 'x', 5);
  b.regalNa(-5.2, GZ + 0.34, 0, 2).kwiat(-9.6, -11.8, 1.7).kwiat(-0.7, -19.3, 1.6).obrazek(1, -10.06, 2.4, -15.6, PI / 2, 1.8); zyrandol(b, -5, -15.6, HG, 1.05, 0.6);
  if (gosc) powitanie(b, gosc, 0, -5.6, 0, { x: 0, z: -4, kat: PI });
  b.miejsca['glowa'] = [za]; b.miejsca['kancelaria'] = [...biurka.map((x) => x.za), ...narada]; b.miejsca['goscieStolu'] = [przyStole[1]!];
  const dol = (x: number, z: number, kat: number): Miejsce => ({ x, y: -DOL, z, kat, siedzi: false });
  b.miejsca['straz'] = [dol(-2, 14.3, PI), dol(2, 14.3, PI), stoi(5.1, -6, 0)];
  b.miejsca['kuluary'] = [stoi(3.4, -4.4, 1.2), stoi(4.3, -4.1, 1.2 + PI), dol(-4.6, 11.4, 0.6), dol(-4, 12.2, 0.6 + PI)];
  for (const m of [...b.miejsca['straz'], ...b.miejsca['kuluary']]) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('audiencja', 'Gabinet prezydencki', 'Poproś o podpis albo o weto', 3.4, -16.6, { x: 3.4, z: -14.8, kat: PI }, 2.5)
    .cel('podpisy', 'Stolik do podpisów', 'Sprawdź, co już podpisano', -6.2, 0.4, { x: -6.2, z: -1.1, kat: 0 }, 1.9)
    .cel('kancelariaGlowy', 'Kancelaria', 'Ambasadorowie i drugi podpis', -2.8, -16.9, { x: -2.8, z: -15.4, kat: PI }, 1.9)
    .cel('wyjazd', 'Wyjście z pałacu', 'Wróć na plac albo jedź dalej', 0, 15, { x: 0, z: 13.7, kat: PI }, 1.8);
  b.napisy.push({ x: 5, z: -15.2, tekst: 'Gabinet' }, { x: -5, z: -15.2, tekst: 'Kancelaria' }, { x: 0, z: -2, tekst: 'Sala Kolumnowa' }, { x: 0, z: 11.6, tekst: 'Sień' });
  return b.skoncz({
    wejscie: { x: 0, z: 13.4, kat: PI }, y: (_x, z) => (z >= 8 ? -DOL : z > 4.4 ? -DOL + (DOL * (8 - z)) / 3.6 : 0),
    gdzie: (x, z) => (z > 8.05 ? Math.abs(x) < 7 && z < 15 : z > 3 ? Math.abs(x) < 1.4 : z > -11 ? Math.abs(x) < 9 : Math.abs(x) < GX && z > GZ),
    trasy: [[[2.2, -3], [2.2, 1.6], [-3, 1.6], [-3, -3]], [[-1, 10], [-1, 13]]], zasieg: 22, sila: 0.85, niebo: 2.4, ziemia: 0xb0a08c,
  });
}
const dywanObramowanie = (): ReturnType<typeof wykladzina> => wykladzina('#7c7a4a', 13);

// ---------- Kancelaria premiera ----------

export interface Resorcik { id: string; nazwa: string }
/** Według zdjęć: marmurowy hol z rzędem flag, krata ze złotymi gałązkami i sala Rady Ministrów ze stołem w podkowę. Korytarz ministerstw i gabinet premiera są wymyślone. */
export function kancelaria(resorty: readonly Resorcik[], gosc: GoscZagraniczny | null = null): Strefa {
  const b = new Dom();
  b.stolarka = polysk({ map: drewno('#3a231a', 5) }); b.plycina = polysk({ map: drewno('#4f3226', 9) });
  const [H, Z, KOR] = [4.4, 10, -4.6];
  const [krem, posadzka, braz, trzon, bialyMarmur, popiel, parkiet, dywan, bezowa, ciemna] = [mat({ color: 0xf1e8cf, emissive: 0x1d1a12 }), polysk({ map: kamien('#e6d8bd', [1.1, 1.1], 14, true), specular: 0x776a55, shininess: 60 }), polysk({ map: marmurZylkowany('#4a3329', '#b59a80', [1.4, 1.4], 87) }), polysk({ map: marmurZylkowany('#a3a59b', '#5f625c', [1.5, 2], 89), specular: 0x888888 }), polysk({ map: marmurZylkowany('#dcdcda', '#8d9093', [1.5, 1], 93) }), mat({ color: 0x9aa09f }), mat({ map: drewno('#8f5f39', 23) }), mat({ map: wykladzina('#8a1f2c') }), mat({ map: wykladzina('#a8956c') }), polysk({ map: drewno('#2c1a14', 11) })];
  b.biel.emissive.setHex(0x514d42);
  // Hol
  b.podloga(posadzka, -8, 0, 8, Z).sufit(-8, 0, 8, Z, H);
  for (const z of [3, 7]) b.blok(braz, 0, 0, z, 16, 0.006, 0.7); for (const x of [-5.2, -1.8, 1.8, 5.2]) b.blok(braz, x, 0, 5, 0.6, 0.007, 10);
  b.sciana('x', 0, -20, 22, H, krem, [{ gdzie: -6.6, szer: 1.6, wys: 2.7 }, { gdzie: 6.6, szer: 1.6, wys: 2.7 }], null).sciana('x', Z, -20, 22, H, krem, [], null).sciana('z', -8, 0, Z, H, krem, [{ gdzie: 5, szer: 1.8, wys: 2.7, skrzydla: -1 }], null).sciana('z', 8, 0, Z, H, krem, [{ gdzie: 5, szer: 1.8, wys: 2.7 }], null);
  for (const x of [-5.2, -1.8, 1.8, 5.2]) for (const z of [3, 7]) b.blok(braz, x, 0, z, 0.95, 0.14, 0.95).walec(trzon, x, 0.14, z, 0.4, H - 0.75, 0.36, 28).walec(b.bialy, x, H - 0.62, z, 0.36, 0.16, 0.5, 24).blok(b.bialy, x, H - 0.46, z, 1, 0.1, 1).zderz(x, z, 0.85, 0.85, true);
  for (const z of [3, 7]) b.blok(b.biel, 0, H - 0.36, z, 16, 0.36, 0.7); for (const x of [-5.2, -1.8, 1.8, 5.2]) b.blok(b.biel, x, H - 0.3, 5, 0.7, 0.3, Z);
  for (const x of [-3.5, 0, 3.5]) for (const z of [1.3, 5, 8.6]) b.blok(b.lampa, x, H - 0.05, z, 1.5, 0.05, z === 5 ? 1.5 : 0.8);
  // Ściana z flagami między pilastrami z marmuru
  b.blok(popiel, 0, 0.36, 0.13, 7, 3.3, 0.06).blok(braz, 0, 0, 0.42, 8, 0.32, 0.72).zderz(0, 0.5, 8, 0.8);
  for (const s of [-1, 1]) { b.blok(bialyMarmur, s * 4.4, 0, 0.2, 1.3, H - 0.4, 0.22); b.walec(b.mosiadz, s * 3, 2.1, 0.34, 0.03, 1.1, 0.02, 8); for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const x = s * 3 + (i - 2) * 0.14; b.dodaj(b.mosiadz, new BoxGeometry(0.12, 0.02, 0.05).translate(x, 2.3 + k * 0.36, 0.4)).walec(b.lampa, x, 2.33 + k * 0.36, 0.4, 0.02, 0.14, 0.02, 6); } }
  flagi(b, Array.from({ length: 8 }, (_, i) => [-1.75 + i * 0.5, 0.32, 0.5, i % 2 === 0] as const), 2.2, true);
  // Krata ze złotymi gałązkami przy wejściu
  b.naScianie(obraz(zlotaKrata()), 0, 1.75, Z - 0.13, 5.6, 3.5, PI).blok(b.czarny, 0, 3.5, Z - 0.16, 5.9, 0.14, 0.16).blok(b.czarny, -2.88, 0, Z - 0.16, 0.14, 3.5, 0.16).blok(b.czarny, 2.88, 0, Z - 0.16, 0.14, 3.5, 0.16).blok(braz, 0, 0, Z - 1.1, 5.4, 0.009, 0.3);
  b.tabliczka('GABINET PREMIERA', '#7a1f2b', -7.86, 3.15, 5, PI / 2, 2).tabliczka('RADA MINISTRÓW', '#2c3d72', 7.86, 3.15, 5, -PI / 2, 2); for (const s of [-1, 1]) b.tabliczka('MINISTERSTWA', '#3a3a3a', s * 6.6, 3.1, 0.14, 0, 1.8).kwiat(s * 7.3, 9.2, 1.7);
  // Sala Rady Ministrów: stół w podkowę
  const [S0, S1] = [8, 22];
  b.podloga(bezowa, S0, 0, S1, Z).sufit(S0, 0, S1, Z, H).sciana('z', S1, 0, Z, H, krem, [], ciemna);
  for (const s of [0, 1]) b.blok(ciemna, 15, 0, s ? Z - 0.14 : 0.14, 14, 1, 0.05);
  const stol = (x: number, z: number, w: number, d: number): void => { b.blok(ciemna, x, 0.7, z, w, 0.07, d).blok(ciemna, x, 0, z, w - 0.25, 0.7, d - 0.4).zderz(x, z, w, d); };
  stol(14.7, 2.5, 9.4, 0.95); stol(14.7, 7.5, 9.4, 0.95); stol(19.1, 5, 0.95, 4.2);
  const premier = b.siedzenie('bezowe', 20.05, 5, -PI / 2);
  b.miejsca['rada'] = [premier];
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) b.miejsca['rada'].push(b.siedzenie('bezowe', 18.6 - i * 0.93, s < 0 ? 1.65 : 8.35, s < 0 ? 0 : PI));
  for (const m of b.miejsca['rada']) { const [x, z] = [m.x + Math.sin(m.kat) * 0.75, m.z + Math.cos(m.kat) * 0.75]; b.blok(b.czarny, x, 0.77, z, 0.17, 0.05, 0.14).pret(b.czarny, [x, 0.8, z], [m.x + Math.sin(m.kat) * 0.6, 1.1, m.z + Math.cos(m.kat) * 0.6], 0.007, 4).blok(b.papier, m.x + Math.sin(m.kat) * 0.66 + 0.28 * Math.cos(m.kat), 0.775, m.z + Math.cos(m.kat) * 0.66 + 0.28 * Math.sin(m.kat), 0.22, 0.012, 0.28); }
  for (let i = 0; i < 4; i++) for (const z of [2.65, 7.35]) b.walec(b.bialy, 11.4 + i * 2.1, 0.77, z, 0.17, 0.02, 0.17, 16).walec(b.szyba, 11.4 + i * 2.1, 0.79, z, 0.035, 0.2, 0.025, 8);
  b.blok(mat({ color: 0xd4cdb8 }), S1 - 0.13, 1.15, 5, 0.08, 2.2, 2.4).godloNa(S1 - 0.19, 2.6, 5, -PI / 2, 0.85); flagi(b, [[21.5, 0, 4.2, false], [21.5, 0, 5.8, true]], 2.6);
  for (const s of [-1, 1]) b.naScianie(polysk({ color: 0xdfe0d6, specular: 0xffffff }), S1 - 0.13, 2.25, 5 + s * 2.9, 1.7, 2.2, -PI / 2).blok(b.lampa, S1 - 0.2, 1.9, 5 + s * 1.65, 0.08, 0.6, 0.2);
  for (const x of [10.2, 13.2, 16.2, 19.2]) b.naScianie(b.szyba, x, 2.5, Z - 0.13, 1.7, 2.7, PI); for (const x of [10.6, 14.6, 18.6]) b.naScianie(mat({ color: 0xc48f78 }), x, 2.4, 0.13, 1.1, 1.9, 0);
  b.blok(b.lampa, 15, H - 0.05, 0.6, 12.6, 0.05, 0.25).blok(b.lampa, 15, H - 0.05, 9.4, 12.6, 0.05, 0.25).blok(b.lampa, 15, H - 0.05, 5, 6, 0.05, 0.9); b.kwiat(21.3, 9.2, 2);
  // Gabinet premiera
  b.podloga(parkiet, -20, 0, -8, Z).sufit(-20, 0, -8, Z, H).blok(dywan, -14, 0, 4.6, 7.4, 0.015, 5.8).sciana('z', -20, 0, Z, H, krem, [], ciemna);
  const { za, goscie } = b.biurko(-14, 2.6, 1, 2.8);
  b.godloNa(-14, 3, 0.14, 0, 1).regalNa(-17.1, 0.34, 0, 2.8).regalNa(-10.9, 0.34, 0, 2.8).kwiat(-19.3, 0.8, 1.8).blok(b.lampa, -14, H - 0.06, 5, 2.4, 0.05, 1.2); flagi(b, [[-15.4, 0, 0.8, false], [-15.9, 0, 0.8, false], [-12.6, 0, 0.8, true], [-12.1, 0, 0.8, true]], 2.6);
  const skora = mat({ color: 0x6b2f25 }, true);
  b.kanapa(skora, -17.2, 7.2, 0, 2.4).kanapa(skora, -17.2, 9.2, PI, 2.4).mebel(b.jasneDrewno, -17.2, 0, 8.2, 1.4, 0.42, 0.6).obrazek(0, -19.86, 2.2, 5, PI / 2, 2.2); for (const x of [-17.2, -14, -10.8]) b.naScianie(b.szyba, x, 2.5, Z - 0.14, 1.7, 2.6, PI);
  b.miejsca['premier'] = [za, ...goscie, stoi(-10.6, 4.2, -PI / 2)];
  // Korytarz: drzwi każdego ministerstwa
  b.podloga(posadzka, -20, KOR, 22, 0).blok(dywan, 1, 0, KOR / 2, 41, 0.01, 1.5).sufit(-20, KOR, 22, 0, 3.6).sciana('z', -20, KOR, 0, 3.6, krem, [], ciemna).sciana('z', 22, KOR, 0, 3.6, krem, [], ciemna);
  const krok = 41 / Math.max(1, resorty.length);
  const drzwiX = resorty.map((_, i) => -19.5 + (i + 0.5) * krok);
  b.sciana('x', KOR, -20, 22, 3.6, krem, drzwiX.map((x) => ({ gdzie: x, szer: 1.05, wys: 2.25, zamkniete: true })), null);
  resorty.forEach((r, i) => {
    const x = drzwiX[i]!;
    b.tabliczka(r.nazwa.replace(/^Ministerstwo /, ''), kolorResortu(r.id), x, 2.72, KOR + 0.14, 0, Math.min(1.9, krok - 0.2)).blok(mat({ color: kolorResortu(r.id) }), x, 2.42, KOR + 0.12, 1.2, 0.07, 0.05);
    b.cel(`ministerstwo/${r.id}`, r.nazwa, 'Wejdź do gabinetu', x, KOR, { x, z: KOR + 1.25, kat: 0 }, 1.6);
  });
  for (let i = 0; i < 9; i++) { const x = -17.6 + i * 4.65; b.blok(b.lampa, x, 3.55, KOR / 2, 1.4, 0.05, 0.4); if (Math.abs(Math.abs(x) - 6.6) > 1.6) b.obrazek(i, x, 2, -0.14, PI, 1.2); }
  b.miejsca['straz'] = [stoi(2.4, 8.9, PI)]; b.miejsca['kuluary'] = [stoi(-3.6, 4.6, 1.3), stoi(-2.9, 5, 1.3 + PI), stoi(12.6, -0.6, PI), stoi(-14, -0.6, PI)];
  for (const m of [...b.miejsca['straz'], ...b.miejsca['kuluary']]) b.zderz(m.x, m.z, 0.3, 0.3);
  if (gosc) powitanie(b, gosc, 3.5, 1.9, 0, { x: 3.5, z: 3.5, kat: PI });
  b.cel('rada', 'Sala Rady Ministrów', 'Posiedzenie rządu', 13.4, 5, { x: 11.6, z: 5, kat: PI / 2 }, 2.4)
    .cel('premier', 'Gabinet premiera', 'Sprawy rządu', -14, 4, { x: -14, z: 5.6, kat: PI }, 2.5)
    .cel('wyjazd', 'Wyjście z kancelarii', 'Wróć na plac albo jedź dalej', 0, Z, { x: 0, z: Z - 1.4, kat: PI }, 1.8);
  b.napisy.push({ x: -14, z: 6.6, tekst: 'Gabinet premiera' }, { x: 14, z: 5.4, tekst: 'Rada Ministrów' }, { x: 0, z: 5.4, tekst: 'Hol' }, { x: 0, z: -1.4, tekst: 'Ministerstwa' });
  return b.skoncz({ wejscie: { x: 0, z: 8.4, kat: PI }, gdzie: (x, z) => x > -20 && x < 22 && z > KOR && z < Z, trasy: [[[0.9, 8], [0.9, 1.8], [-3.4, 1.8], [0.9, 1.8]], [[-18, -2.8], [20, -2.8]], [[18, -1.5], [-18, -1.5]]], zasieg: 24, srodek: 1, sila: 0.8, niebo: 2.4, ziemia: 0xb0a08c });
}

// ---------- Parlament Europejski ----------

/** Barwy flag państw Unii w trzech pasach. To znaki z daleka, a nie dokładne flagi. */
const PASY: readonly (readonly [number, number, number])[] = [[0xc8102e, 0xffffff, 0xc8102e], [0x1b1b1b, 0xf6d21f, 0xc8102e], [0xffffff, 0x1f8a4c, 0xc8102e], [0xc8102e, 0xffffff, 0x1f4fa3], [0xffffff, 0xd9861a, 0xffffff], [0x1f4fa3, 0xffffff, 0xc8102e], [0xc8102e, 0xffffff, 0xc8102e], [0x1f4fa3, 0x1b1b1b, 0xffffff], [0xffffff, 0x1f4fa3, 0xffffff], [0x1f4fa3, 0xffffff, 0xc8102e], [0x1b1b1b, 0xc8102e, 0xf6d21f], [0x1f4fa3, 0xffffff, 0x1f4fa3], [0xc8102e, 0xffffff, 0x1f8a4c], [0x1f8a4c, 0xffffff, 0xd9861a], [0x1f8a4c, 0xffffff, 0xc8102e], [0xc8102e, 0xffffff, 0xc8102e], [0xf6d21f, 0x1f8a4c, 0xc8102e], [0xc8102e, 0xffffff, 0x35b3e9], [0xffffff, 0xc8102e, 0xffffff], [0xc8102e, 0xffffff, 0x1f4fa3], [0xffffff, 0xc8102e, 0xc8102e], [0x1f8a4c, 0xc8102e, 0xc8102e], [0x1f4fa3, 0xf6d21f, 0xc8102e], [0xffffff, 0x1f4fa3, 0xc8102e], [0xffffff, 0x1f4fa3, 0xc8102e], [0xc8102e, 0xf6d21f, 0xc8102e], [0x1f4fa3, 0xf6d21f, 0x1f4fa3]];
function flagiPanstw(b: Dom, barwy: Map<number, Material>, l: readonly (readonly [number, number, number])[], wys = 2.6, od = 0): void {
  const barwa = (k: number): Material => { const m = barwy.get(k) ?? mat({ color: k }); barwy.set(k, m); return m; };
  l.forEach(([x, y, z], i) => {
    b.walec(b.mosiadz, x, y, z, 0.02, wys, 0.016, 6).walec(b.mosiadz, x, y, z, 0.14, 0.05, 0.1, 12);
    PASY[(i + od) % PASY.length]!.forEach((k, n) => b.dodaj(barwa(k), new CylinderGeometry(0.035, 0.085, wys * 0.62, 6, 1, true).translate(x + (n - 1) * 0.1, y + wys * 0.64, z + 0.07)));
  });
}
/** Według zdjęcia sali w Strasburgu: błękitne ławy w półkolu, biała podświetlona ściana, wielka flaga i galeria dookoła. */
export function europarlament(ile = 330, tresc: readonly Telebim[] = []): Strefa {
  const b = new Dom();
  const naEkranie = ekrany(tresc);
  const m = { podloga: mat({ map: wykladzina('#b39a70') }), pulpit: polysk({ color: 0x1b4596, specular: 0x5577aa }), blat: polysk({ color: 0x8fa9dd, specular: 0x99aacc }), papier: mat({ color: 0xf6f4ee }) };
  const { miejsca, promien, wys, wolno, y } = amfiteatr(b, ile, { r0: 5.4, krok: 1.02, stopien: 0.17, naOsobe: 0.68, kat: [0.05, PI - 0.05], przejscia: 5, szerPrzejscia: 1.15, minRzedow: 8, maxRzedow: 14 }, m);
  const [R, Z0, H] = [promien + 1.5, -7.4, 8.6];
  const [sciana, granat, szklo, ciemna] = [mat({ map: zaluzje(), emissive: 0x5d646c }), mat({ color: 0x16408f }), mat({ color: 0x2b4a4a }), mat({ color: 0x23282f })];
  b.biel.emissive.setHex(0x66686c);
  b.podloga(m.podloga, -R, Z0, R, 0.3).dodaj(m.podloga, pierscien(promien + 0.35, R + 0.2, -0.02, wys, 0, PI, 60)).dodaj(m.podloga, pierscien(0.01, 5.4, -0.04, 0, 0, PI, 40));
  // Ściana z żaluzji, ciemny pas okien tłumaczy i galeria dla gości
  b.dodaj(sciana, pierscien(R, R + 0.15, 0, 3.4, 0, PI, 72)).dodaj(szklo, pierscien(R + 0.3, R + 0.4, 3.4, 4, 0, PI, 72)).dodaj(sciana, pierscien(R, R + 0.15, 4, 5.4, 0, PI, 72)).dodaj(b.bialy, pierscien(R - 0.25, R + 3.4, 5.4, 5.6, 0, PI, 72)).dodaj(mat({ color: 0xbfd6da, transparent: true, opacity: 0.4 }), pierscien(R - 0.22, R - 0.18, 5.6, 6.3, 0, PI, 72)).dodaj(b.bialy, pierscien(R - 0.26, R - 0.14, 6.3, 6.37, 0, PI, 72)).dodaj(granat, pierscien(R + 2.9, R + 3, 5.6, 7.3, 0, PI, 40)).dodaj(ciemna, pierscien(R + 3.3, R + 3.4, 5.6, H, 0, PI, 60));
  b.sciana('x', Z0, -R, R, H, sciana, [], null);
  for (const s of [-1, 1]) b.sciana('z', s * R, Z0, 0.2, H, sciana, [{ gdzie: -2.6, szer: 2, wys: 2.5, zamkniete: true }], null);
  b.blok(b.biel, 0, H, (Z0 + R) / 2, 2 * R + 7, 0.1, R - Z0 + 7); for (let i = 0; i < 7; i++) b.blok(b.lampa, 0, H - 0.05, Z0 + 2 + i * 3.1, 2 * R - 4, 0.04, 0.5).blok(b.bialy, 0, H - 0.35, Z0 + 3.4 + i * 3.1, 2 * R, 0.35, 0.3);
  // Prezydium w trzech stopniach, nad nim flaga
  for (const [i, [z, w]] of ([[-3.7, 7.6], [-4.8, 8.4], [-5.9, 9.2]] as const).entries()) b.blok(m.podloga, 0, 0, z - 0.35, w, 0.3 * (i + 1), 1.15).blok(m.pulpit, 0, 0.3 * i, z + 0.24, w, 1.1, 0.08).blok(m.blat, 0, 0.3 * i + 1.06, z + 0.05, w, 0.05, 0.42);
  b.zderz(0, -5, 9.6, 4.2);
  const prezydium = [-3, -1.8, -0.6, 0.6, 1.8, 3].map((x): Miejsce => ({ x, y: 0.6, z: -5.45, kat: 0, siedzi: true }));
  const przewodniczaca: Miejsce = { x: 0, y: 0.9, z: -6.5, kat: 0, siedzi: true };
  b.siedzenia.czarne.push(...miejsca, ...prezydium, przewodniczaca);
  b.naScianie(obraz(flagaPozioma()), 0, 5.1, Z0 + 0.14, 4.6, 3.07, 0);
  const barwy = new Map<number, Material>();
  flagiPanstw(b, barwy, Array.from({ length: 14 }, (_, i) => [-6.1 - (i % 7) * 0.42, 0, Z0 + 0.55 + Math.floor(i / 7) * 0.4] as const)); flagiPanstw(b, barwy, Array.from({ length: 13 }, (_, i) => [6.1 + (i % 7) * 0.42, 0, Z0 + 0.55 + Math.floor(i / 7) * 0.4] as const), 2.6, 14);
  for (const s of [-1, 1]) b.zderz(s * 7.4, Z0 + 0.8, 3.6, 1).blok(b.czarny, s * (R - 4.4), 3.4, Z0 + 0.18, 2.8, 1.6, 0.08).naScianie(naEkranie[s < 0 ? 0 : 1]!, s * (R - 4.4), 4.2, Z0 + 0.24, 2.6, 1.45, 0);
  // Mównica oraz ławy Komisji i Rady po bokach
  b.dodaj(m.pulpit, new BoxGeometry(0.7, 1.1, 0.4).translate(0, 0.55, -1.7)).blok(m.blat, 0, 1.1, -1.72, 0.8, 0.05, 0.5).zderz(0, -1.7, 0.8, 0.5); for (const x of [-0.14, 0.14]) b.pret(b.czarny, [x, 1.14, -1.7], [x, 1.42, -1.84], 0.009, 5);
  const lawy: Miejsce[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s * (6.9 + i * 1.25); b.mebel(m.pulpit, x, 0, -2.6, 0.12, 0.95, 3).blok(m.blat, x + s * 0.2, 0.9, -2.6, 0.45, 0.05, 3); for (let k = 0; k < 4; k++) { const f = { x: x + s * 0.68, y: 0, z: -3.7 + k * 0.76, kat: (-s * PI) / 2, siedzi: true }; lawy.push(f); b.siedzenia.czarne.push(f); } b.zderz(x + s * 0.65, -2.6, 0.7, 3); }
  for (const s of [-1, 1]) b.tabliczka(s < 0 ? 'KOMISJA' : 'RADA', '#16408f', s * 6.83, 0.55, -2.6, (-s * PI) / 2, 1.2);
  b.tabliczka('WYJŚCIE', '#1f6a50', -R + 0.14, 2.85, -2.6, PI / 2, 1.3).tabliczka('SALA SZCZYTÓW', '#16408f', R - 0.14, 2.85, -2.6, -PI / 2, 1.9);
  b.miejsca['lawy'] = miejsca; b.miejsca['prezydium'] = [przewodniczaca, ...prezydium]; b.miejsca['komisja'] = lawy; b.miejsca['mowca'] = [stoi(0, -2.35, 0)]; b.zderz(0, -2.35, 0.4, 0.4);
  b.cel('delegacja', 'Ławy polskiej delegacji', 'Usiądź z naszymi posłami', 0, 4.9, { x: 0, z: 3.7, kat: 0 }, 1.7)
    .cel('aktyUE', 'Mównica', 'Projekty i głosowania', 0, -1.5, { x: 0, z: -0.1, kat: PI }, 1.8)
    .cel('grupyUE', 'Tablica grup', 'Kto z kim w Parlamencie', 5.9, -0.7, { x: 4.8, z: -0.4, kat: 2 }, 1.6)
    .cel('komisjaUE', 'Ławy Komisji', 'Pieniądze, prawo i zaległości', -6.7, -2.6, { x: -5.6, z: -1.8, kat: -PI / 2 - 0.4 }, 1.7)
    .cel('szczyty', 'Sala szczytów', 'Rada Europejska i Komisja', R, -2.6, { x: R - 1.3, z: -2.6, kat: -PI / 2 }, 1.8)
    .cel('wyjazd', 'Wyjście z Parlamentu', 'Wróć do kraju albo jedź dalej', -R, -2.6, { x: -R + 1.3, z: -2.6, kat: PI / 2 }, 1.8);
  b.napisy.push({ x: 0, z: -4.4, tekst: 'Prezydium' }, { x: 0, z: 9.4, tekst: 'Posłowie' }, { x: -R - 2.6, z: -2, tekst: 'Wyjście' }, { x: R + 2.6, z: -2, tekst: 'Szczyty' });
  return b.skoncz({ wejscie: { x: -R + 1.4, z: -0.9, kat: PI / 2 + 0.28 }, gdzie: (x, z) => Math.abs(x) < R && z > Z0 && wolno(x, z), y, trasy: [[[-4.6, 0.6], [4.4, 0.6]]], zasieg: 22, sila: 0.5, niebo: 2.3, ziemia: 0xb8b4aa });
}
/** Według zdjęcia sali szczytów: okrągły stół, dywan i sufit z kolorowych pól. `osob`: ile państw siada przy stole. */
export function salaSzczytow(osob: number, tresc: readonly Telebim[] = []): Strefa {
  const b = new Dom();
  const naEkranie = ekrany(tresc);
  const [R, H] = [11, 5.4];
  const [dywan, sufit, sciana, szyby, blat, deska, kwiaty] = [mat({ map: mozaika(false) }), mat({ map: mozaika(true), emissive: 0x3c3c3c }), mat({ color: 0xb9b6b0 }), polysk({ color: 0x2a2f36, specular: 0x8899aa }), polysk({ map: drewno('#d9b98a', 31) }), polysk({ map: drewno('#c79f6b', 33) }), [mat({ color: 0xd62f3a }), mat({ color: 0xe8604a }), b.zielen]];
  b.dodaj(dywan, new CircleGeometry(R + 0.2, 64).rotateX(-PI / 2)).dodaj(sufit, new CircleGeometry(R + 0.2, 64).rotateX(PI / 2).translate(0, H, 0)).dodaj(jasny(0xfdfdf8), pierscien(4.2, 4.7, H - 0.12, H - 0.06, 0, 2 * PI, 64)).dodaj(b.bialy, pierscien(4.7, 4.9, H - 0.3, H - 0.04, 0, 2 * PI, 64));
  const lamp = b.lampa; for (let i = 0; i < 24; i++) { const a = (i * PI) / 12; b.dodaj(lamp, new CylinderGeometry(0.09, 0.09, 0.03, 10).translate(Math.sin(a) * 7.6, H - 0.03, Math.cos(a) * 7.6)); }
  b.dodaj(sciana, pierscien(R, R + 0.15, 0, 2.7, 0, 2 * PI, 72)).dodaj(szyby, pierscien(R + 0.25, R + 0.4, 2.7, 3.9, 0, 2 * PI, 72)).dodaj(deska, pierscien(R - 0.1, R + 0.2, 2.62, 2.74, 0, 2 * PI, 72)).dodaj(sciana, pierscien(R, R + 0.15, 3.9, H, 0, 2 * PI, 72));
  for (let i = 0; i < 20; i++) { const a = (i * PI) / 10 + 0.08; b.dodaj(b.bialy, new BoxGeometry(0.06, 1.2, 0.1).rotateY(a).translate(Math.sin(a) * (R + 0.2), 3.3, Math.cos(a) * (R + 0.2))); }
  // Stół z pierścienia, kwiaty w środku
  b.dodaj(blat, pierscien(3.2, 4.15, 0.7, 0.76, 0, 2 * PI, 72)).dodaj(deska, pierscien(3.9, 3.98, 0, 0.7, 0, 2 * PI, 72)).dodaj(deska, pierscien(3.2, 3.28, 0.2, 0.7, 0, 2 * PI, 72));
  for (let i = 0; i < 7; i++) { const a = (i * 2 * PI) / 7; b.walec(b.szyba, Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3, 0.12, 0.6, 0.14, 12); bukiet(b, Math.sin(a) * 1.3, 0.58, Math.cos(a) * 1.3, kwiaty, 0.34); }
  const l: Miejsce[] = [];
  for (let i = 0; i < osob; i++) {
    const a = PI + ((i + 0.5) * 2 * PI) / osob; const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const m = { x: sx * 4.75, y: 0, z: sz * 4.75, kat: a + PI, siedzi: true };
    l.push(m); b.siedzenia.czarne.push(m);
    b.dodaj(b.papier, new BoxGeometry(0.24, 0.012, 0.3).rotateY(a).translate(sx * 3.86, 0.768, sz * 3.86)).dodaj(b.bialy, new BoxGeometry(0.34, 0.12, 0.03).rotateY(a).translate(sx * 3.5, 0.82, sz * 3.5)).pret(b.czarny, [sx * 3.6 + sz * 0.22, 0.76, sz * 3.6 - sx * 0.22], [sx * 3.85 + sz * 0.22, 1.05, sz * 3.85 - sx * 0.22], 0.008, 4);
  }
  for (const s of [-1, 1]) { const a = s * 0.62 + PI; b.dodaj(b.czarny, new BoxGeometry(2, 1.2, 0.08).rotateY(a + PI).translate(Math.sin(a) * (R - 0.3), 1.75, Math.cos(a) * (R - 0.3))).naScianie(naEkranie[s < 0 ? 0 : 1]!, Math.sin(a) * (R - 0.36), 1.75, Math.cos(a) * (R - 0.36), 1.86, 1.06, a + PI); }
  const barwy = new Map<number, Material>(); flagiPanstw(b, barwy, Array.from({ length: 14 }, (_, i) => [(i - 6.5) * 0.42, 0, -Math.sqrt((R - 0.5) ** 2 - ((i - 6.5) * 0.42) ** 2)] as const), 2.4);
  // Stolik Komisji i stanowisko do rozmów w cztery oczy
  b.mebel(deska, -8.6, 0, 1.6, 0.8, 0.75, 2.2).tabliczka('KOMISJA', '#16408f', -8.18, 0.45, 1.6, PI / 2, 1.1); const kom = [1, 2.2].map((z) => b.siedzenie('czarne', -9.4, z, PI / 2));
  b.kanapa(mat({ color: 0x2f5fa8 }, true), 9.2, -0.4, -PI / 2, 2).mebel(blat, 8, 0, -0.4, 0.6, 0.45, 0.9);
  b.blok(b.stolarka, 0, 0, R - 0.12, 2.2, 2.5, 0.16).blok(b.zloto, 0.12, 1, R - 0.22, 0.05, 0.24, 0.06).blok(b.zloto, -0.12, 1, R - 0.22, 0.05, 0.24, 0.06);
  b.miejsca['stol'] = l; b.miejsca['komisja'] = kom; b.miejsca['tlumacze'] = [stoi(-2.2, 9.6, PI), stoi(6.4, 6.6, -2.4), stoi(-6.8, -6.4, 0.8)]; for (const m of b.miejsca['tlumacze']) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('szczyt', 'Okrągły stół', 'Rada Europejska', 0, 5.3, { x: 0, z: 6.7, kat: PI }, 1.9)
    .cel('komisjaUE', 'Stolik Komisji', 'Pieniądze, prawo i zaległości', -7.9, 1.6, { x: -6.9, z: 1.6, kat: -PI / 2 }, 1.5)
    .cel('rozmowyUE', 'Kanapa w rogu', 'Rozmowy z innymi państwami', 8, -0.4, { x: 6.8, z: 0.2, kat: PI / 2 + 0.3 }, 1.7)
    .cel('drzwi', 'Wyjście', 'Wróć na salę plenarną', 0, R, { x: 0, z: R - 1.4, kat: 0 }, 1.7);
  b.napisy.push({ x: 0, z: 0.4, tekst: 'Rada' }, { x: 0, z: R + 1.2, tekst: 'Wyjście' }, { x: -9, z: 3.8, tekst: 'Komisja' }, { x: 9, z: -2.2, tekst: 'Rozmowy' });
  return b.skoncz({ wejscie: { x: 0, z: R - 1.6, kat: PI }, gdzie: (x, z) => { const r = Math.hypot(x, z); return r < R - 0.3 && r > 5.35; }, trasy: [[[3.4, 8], [7, 5]]], zasieg: 14, sila: 0.55, niebo: 2.4, ziemia: 0xc8c0b8 });
}

// ---------- Urząd marszałkowski ----------

/** Wnętrze wymyślone: sala sejmiku z ławami w półkolu, hol i gabinet marszałka województwa. */
export function urzadMarszalkowski(nazwa: string, radnych: number): Strefa {
  const b = new Dom();
  const m = { podloga: mat({ map: wykladzina('#6f7f92') }), pulpit: polysk({ map: drewno('#a9774a', 12) }), blat: polysk({ map: drewno('#c4935f', 16) }), papier: mat({ color: 0xf6f4ee }) };
  const { miejsca, promien, wys, wolno, y } = amfiteatr(b, radnych, { r0: 3.7, krok: 1.25, stopien: 0.14, naOsobe: 0.86, kat: [0.1, PI - 0.1], przejscia: 3, szerPrzejscia: 1.15, minRzedow: 2, maxRzedow: 5 }, m);
  const [X, Z0, Z1, H] = [promien + 1.7, -5, promien + 1.7, 4.6];
  const [sciana, jasna, posadzka, parkiet, dywan, zielona] = [mat({ color: 0xeeeae0 }), mat({ color: 0xf6f1e4 }), mat({ map: kamien('#cdc6b8', [1.2, 1.2], 14, true) }), mat({ map: drewno('#a67a4e', 25) }), mat({ map: wykladzina('#7a3038') }), mat({ color: 0xc9d6c6 })];
  b.podloga(m.podloga, -X, Z0, X, Z1).dodaj(m.podloga, pierscien(promien + 0.6, promien + 1.6, -0.02, wys, 0, PI, 40)).sufit(-X, Z0, X, Z1, H);
  const [HX, HZ] = [-X - 9, 5];
  b.sciana('x', Z0, HX, X, H, sciana).sciana('x', Z1, -X, X, H, sciana).sciana('z', X, Z0, Z1, H, sciana).sciana('z', -X, Z0, Math.max(Z1, 11), H, sciana, [{ gdzie: -2, szer: 1.8, wys: 2.6 }]);
  // Prezydium sejmiku, mównica i ekran z wynikiem
  b.blok(m.podloga, 0, 0, -3.95, 6.4, 0.3, 1.7).blok(b.drewno, 0, 0, -3.1, 5.4, 1.1, 0.1).blok(b.jasneDrewno, 0, 1.05, -3.3, 5.4, 0.05, 0.6).zderz(0, -3.95, 6.4, 1.9);
  const prezydium = [-1.4, 0, 1.4].map((x): Miejsce => ({ x, y: 0.3, z: -4, kat: 0, siedzi: true })); b.siedzenia.skora.push(...prezydium); b.siedzenia.stol.push(...miejsca);
  b.godloNa(0, 3.2, Z0 + 0.14, 0, 0.9).tabliczka('SEJMIK WOJEWÓDZTWA', '#2c3d72', 0, 2.2, Z0 + 0.14, 0, 2.4); flagi(b, [[-2.6, 0, Z0 + 0.5, false], [2.6, 0, Z0 + 0.5, true]], 2.5);
  b.mebel(b.drewno, 1.9, 0, -1.7, 0.7, 1.1, 0.45).blok(b.jasneDrewno, 1.9, 1.1, -1.7, 0.8, 0.05, 0.55).blok(b.czarny, X - 0.14, 1.5, -2.4, 0.08, 1.4, 2.4).naScianie(jasny(0x24405c), X - 0.19, 2.2, -2.4, 2.25, 1.27, -PI / 2);
  for (let i = 0; i < 4; i++) b.naScianie(b.szyba, X - 0.13, 2.5, 1.2 + i * 2.1, 1.4, 2.3, -PI / 2).blok(b.lampa, -X + 2.4 + (i * (2 * X - 4.8)) / 3, H - 0.05, 2.4, 1.2, 0.05, 2.6);
  // Hol z herbem, planem inwestycji i kanapą
  b.podloga(posadzka, HX, Z0, -X, HZ).sufit(HX, Z0, -X, HZ, H - 0.6).sciana('z', HX, Z0, 11, H, sciana, [{ gdzie: 0, szer: 2.2, wys: 2.7, zamkniete: true }]).sciana('x', HZ, HX, -X, H, sciana, [{ gdzie: HX + 5, szer: 1.5, wys: 2.5, skrzydla: 1 }]);
  const S = HX + 4.5;
  b.tabliczka('URZĄD MARSZAŁKOWSKI', '#2c3d72', S, 3.2, Z0 + 0.14, 0, 3).naScianie(obraz(litery([nazwa]), true), S, 2.5, Z0 + 0.15, 4.4, 0.55, 0).blok(dywan, S - 0.4, 0, 0, 7.6, 0.012, 1.8); flagi(b, [[S - 2.8, 0, Z0 + 0.6, false], [S + 2.8, 0, Z0 + 0.6, true]], 2.4);
  b.mebel(b.drewno, S, 0, Z0 + 1.7, 2.4, 1.05, 0.6).blok(b.bialy, S, 1.05, Z0 + 1.7, 2.5, 0.04, 0.7); b.miejsca['recepcja'] = [stoi(S, Z0 + 1, 0)];
  const makiety = [b.zielen, b.bialy, b.zloto]; b.mebel(b.drewno, S + 2.6, 0, 3.3, 1.8, 0.8, 1.2).blok(b.zielen, S + 2.6, 0.8, 3.3, 1.7, 0.03, 1.1); for (let i = 0; i < 14; i++) b.blok(makiety[i % 3]!, S + 1.95 + (i % 7) * 0.21, 0.83, 3.05 + Math.floor(i / 7) * 0.45, 0.13, 0.08 + ((i * 5) % 4) * 0.07, 0.16);
  b.kanapa(mat({ color: 0x3f5a78 }, true), S - 2.2, 4.3, PI, 2.2).kwiat(S - 3.9, 4.3, 1.7).kwiat(S + 3.9, Z0 + 0.7, 1.6).blok(b.lampa, S, H - 0.65, 0, 3, 0.05, 1.2);
  // Gabinet marszałka województwa
  b.podloga(parkiet, HX, HZ, -X, 11).sufit(HX, HZ, -X, 11, H - 0.8).sciana('x', 11, HX, -X, H, jasna).blok(zielona, S, 0, 8.4, 6.4, 0.014, 3.8);
  const { za, goscie } = b.biurko(S + 1, 9.4, -1, 2.4);
  b.godloNa(S + 1, 2.6, 10.86, PI, 0.7).regalNa(HX + 0.34, 8.4, PI / 2, 2.6).kwiat(-X - 0.7, 10.3).obrazek(0, -X - 0.14, 2.1, 8, -PI / 2, 1.7).blok(b.lampa, S, H - 0.85, 8, 1.8, 0.05, 0.8); flagi(b, [[S - 0.6, 0, 10.4, false], [S + 2.6, 0, 10.4, true]], 2.3);
  b.naScianie(b.szyba, S - 2.4, 2.1, 10.86, 1.6, 1.9, PI);
  b.miejsca['radni'] = miejsca; b.miejsca['prezydium'] = prezydium; b.miejsca['marszalek'] = [za]; b.miejsca['goscie'] = [goscie[0]!]; b.miejsca['kuluary'] = [stoi(S - 3, -2.4, 0.8), stoi(S - 2.3, -1.8, 0.8 + PI)];
  for (const q of b.miejsca['kuluary']) b.zderz(q.x, q.z, 0.3, 0.3);
  b.cel('sejmik', 'Sejmik województwa', 'Obrady i układ sił', 0, -2.9, { x: 0, z: -1.2, kat: PI }, 2)
    .cel('marszalekWoj', 'Gabinet marszałka województwa', 'Pieniądze i kierunek rozwoju', S + 1, 8.3, { x: S + 1, z: 6.9, kat: 0 }, 1.9)
    .cel('budowy', 'Makieta inwestycji', 'Budowy w regionie', S + 2.6, 2.6, { x: S + 2.6, z: 1.5, kat: 0 }, 1.6)
    .cel('wyjazd', 'Wyjście z urzędu', 'Wróć na plac albo jedź dalej', HX, 0, { x: HX + 1.3, z: 0, kat: PI / 2 }, 1.8);
  b.napisy.push({ x: 0, z: 2, tekst: 'Sejmik' }, { x: S, z: 1, tekst: 'Hol' }, { x: S - 1.6, z: 8, tekst: 'Marszałek' });
  return b.skoncz({
    wejscie: { x: HX + 1.5, z: 0, kat: PI / 2 + 0.25 }, y: (x, z) => (x > -X ? y(x, z) : 0),
    gdzie: (x, z) => (x > -X ? x < X && z > Z0 && z < Z1 && wolno(x, z) : x > HX && z > Z0 && z < 11), trasy: [[[S - 3.4, 0.6], [S + 3.2, 0.6]]], zasieg: 18, srodek: -5, sila: 0.85, niebo: 2.35, ziemia: 0xb0a08c,
  });
}

// ---------- Ambasada ----------

/** Willa wymyślona: podjazd z flagą Polski i Unii przed wejściem, hol, gabinet ambasadora i sala rozmów. */
export function ambasada(stolica: string, napis = 'AMBASADA RP'): Strefa {
  const b = new Dom();
  const [H, Z] = [3.8, 8];
  const [mur, gzyms, dach, trawa, zwir, krem, blekit, posadzka, parkiet, dywan, kora, lisc] = [mat({ color: 0xf2e8d2 }), mat({ color: 0xffffff }), mat({ color: 0x8c4a38 }), mat({ map: wykladzina('#6f9a55') }), mat({ map: kamien('#c9bfae', [0.7, 0.7], 12, true) }), mat({ map: sztukateria('#f6f1e4', '#efe6d0', H) }), mat({ map: sztukateria('#dfe7ee', '#cdd9e4', H) }), polysk({ map: kamien('#dcd6c8', [1, 1], 14, true) }), mat({ map: drewno('#a67a4e', 25) }), mat({ map: wykladzina('#8f2433') }), mat({ color: 0x5a4433 }, true), mat({ color: 0x5f8f4a }, true)];
  // Ogród i podjazd
  b.podloga(trawa, -30, Z, 30, 34).podloga(trawa, -30, -8, 30, 0).podloga(zwir, -2.6, Z, 2.6, 22, 0.02).podloga(zwir, -8, 13, 8, 17, 0.02).podloga(mat({ color: 0x55575b }), -30, 22, 30, 29, 0.015);
  b.sciana('x', Z, -12, 12, H, mur, [{ gdzie: 0, szer: 2.2, wys: 2.7, skrzydla: -1 }], null).blok(gzyms, 0, H, Z + 0.1, 24.6, 0.3, 0.6).blok(mur, 0, H + 0.3, 4, 24, 3.4, 8.2).blok(gzyms, 0, H + 3.7, 4, 25, 0.3, 9);
  for (let i = 0; i < 4; i++) b.blok(dach, 0, H + 4 + i * 0.5, 4, 24.4 - i * 2.6, 0.52, 8.6 - i * 1.9);
  for (let i = 0; i < 8; i++) { const x = -10.5 + i * 3; b.naScianie(b.szyba, x, H + 2, Z + 0.13, 1.2, 2, 0).blok(gzyms, x, H + 3.05, Z + 0.15, 1.5, 0.14, 0.14); if (Math.abs(x) > 2) b.naScianie(b.szyba, x, 2, Z + 0.13, 1.3, 2.1, 0).blok(gzyms, x, 3.1, Z + 0.15, 1.6, 0.14, 0.14).blok(gzyms, x, 0.85, Z + 0.15, 1.6, 0.1, 0.18); }
  for (const s of [-1, 1]) b.kolumna(gzyms, s * 1.9, Z + 1.7, 3.6, 0.24); b.blok(gzyms, 0, 3.6, Z + 1.1, 5, 0.35, 2.2).godloNa(0, 3.24, Z + 0.14, 0, 0.7).tabliczka(napis, '#7a1f2b', 0, 3.78, Z + 2.24, 0, 2).tabliczka(stolica.toLocaleUpperCase('pl'), '#2c3d72', 3.1, 1.6, Z + 0.17, 0, 1.3);
  // Kamienice po drugiej stronie ulicy, żeby za bramą było miasto
  const kamienice = [mat({ color: 0xe3c9a0 }), mat({ color: 0xc9a48c }), mat({ color: 0xd9d4c6 })];
  for (let i = 0; i < 6; i++) { const [x, h] = [-25 + i * 10, 10 + ((i * 5) % 4)]; b.blok(kamienice[i % 3]!, x, 0, 32, 9.9, h, 3).blok(dach, x, h, 32, 10.1, 0.5, 3.4); for (let k = 0; k < 4; k++) for (let q = 0; q < 3; q++) b.naScianie(b.szyba, x - 3.4 + k * 2.27, 2 + q * 2.9, 30.44, 1.2, 1.8, PI); }
  // Dwa maszty przed wejściem
  flagi(b, [[-3.6, 0, 12.2, false], [3.6, 0, 12.2, true]], 6.2); for (const s of [-1, 1]) b.zderz(s * 3.6, 12.2, 0.6, 0.6).blok(b.bialy, s * 3.6, 0, 12.2, 0.7, 0.18, 0.7);
  for (const [x, z, h] of [[-9, 11, 6], [-14, 15, 7.4], [9.4, 11.4, 6.6], [14.6, 15.4, 7], [-18, 10.5, 7], [19, 11, 7.6]] as const) { b.walec(kora, x, 0, z, 0.2, h * 0.45, 0.13, 8).zderz(x, z, 0.5, 0.5); for (let i = 0; i < 4; i++) b.dodaj(lisc, new IcosahedronGeometry(h * 0.2, 1).translate(x + Math.sin(i * 2.1) * h * 0.12, h * (0.55 + i * 0.1), z + Math.cos(i * 2.1) * h * 0.12)); }
  for (const s of [-1, 1]) { b.zderz(s * 12.3, 20.8, 19, 0.16); for (let i = 0; i < 48; i++) b.blok(b.czarny, s * (2.9 + i * 0.4), 0, 20.8, 0.035, 1.7, 0.035); for (const y of [0.3, 1.5]) b.blok(b.czarny, s * 12.3, y, 20.8, 19, 0.05, 0.05); b.blok(mur, s * 2.6, 0, 20.8, 0.55, 2.1, 0.55).dodaj(b.lampa, new SphereGeometry(0.19, 12, 9).translate(s * 2.6, 2.3, 20.8)).zderz(s * 2.6, 20.8, 0.6, 0.6); for (let i = 0; i < 6; i++) b.dodaj(lisc, new ConeGeometry(0.4, 1.1, 8).translate(s * (4.6 + i * 1.2), 0.5, 9)); b.zderz(s * 7.6, 9, 7, 0.8); }
  b.mebel(mur, 5, 0, 18.8, 1.8, 2.3, 1.6).blok(dach, 5, 2.3, 18.8, 2.2, 0.16, 2).naScianie(b.szyba, 4.09, 1.5, 18.8, 0.9, 0.9, -PI / 2);
  // Hol
  b.podloga(posadzka, -4, 0, 4, Z).sufit(-4, 0, 4, Z, H).blok(dywan, 0, 0, 4.2, 1.8, 0.012, 7).sciana('x', 0, -12, 12, H, krem, [], null).sciana('z', -4, 0, Z, H, krem, [{ gdzie: 4, szer: 1.6, wys: 2.5, skrzydla: -1 }], null).sciana('z', 4, 0, Z, H, krem, [{ gdzie: 4, szer: 1.6, wys: 2.5, skrzydla: 1 }], null).sciana('z', -12, 0, Z, H, blekit, [], null).sciana('z', 12, 0, Z, H, krem, [], null);
  b.godloNa(0, 2.7, 0.14, 0, 1).tabliczka('SALA ROZMÓW', '#2c3d72', -3.86, 2.95, 4, PI / 2, 1.7).tabliczka('AMBASADOR', '#7a1f2b', 3.86, 2.95, 4, -PI / 2, 1.5).kwiat(-3.3, 0.7, 1.6).kwiat(3.3, 0.7, 1.6).mebel(b.drewno, 0, 0, 0.6, 1.8, 0.85, 0.5); bukiet(b, 0, 0.85, 0.6, [mat({ color: 0xd62f3a }), b.bialy], 0.24); zyrandol(b, 0, 4, H, 0.95, 0.55); for (const s of [-1, 1]) b.obrazek(s + 1, s * 3.86, 2.1, 1.7, (-s * PI) / 2, 1.3);
  // Sala rozmów: stół z flagami obu stron
  b.podloga(parkiet, -12, 0, -4, Z).sufit(-12, 0, -4, Z, H);
  b.miejsca['rozmowy'] = b.stol(-8.2, 3.6, 4.6, 1.4, 'x', 9, 'skora'); b.obrazek(2, -8.2, 2.3, 0.15, 0, 2.2); flagi(b, [[-9.9, 0, 0.55, false], [-6.5, 0, 0.55, true]], 2.4); zyrandol(b, -8.2, 3.6, H, 0.95, 0.6); for (let i = 0; i < 4; i++) b.walec(b.szyba, -9.8 + i, 0.77, 3.6, 0.035, 0.18, 0.025, 8); b.kwiat(-11.3, 7.3, 1.6);
  // Gabinet ambasadora
  b.podloga(parkiet, 4, 0, 12, Z).sufit(4, 0, 12, Z, H).blok(dywan, 8.2, 0, 4, 5.4, 0.014, 4);
  const { za, goscie } = b.biurko(8.2, 2.3, 1, 2.4); b.godloNa(8.2, 2.6, 0.14, 0, 0.7).regalNa(5.6, 0.34, 0, 2).regalNa(11.66, 3.4, -PI / 2, 2.6).kwiat(11.3, 7.3).kanapa(mat({ color: 0x7a3038 }, true), 9.6, 7.3, PI, 2); flagi(b, [[7, 0, 0.6, false], [9.5, 0, 0.6, true]], 2.3); b.blok(b.lampa, 8.2, H - 0.05, 4, 1.8, 0.05, 0.8);
  b.dodaj(mat({ color: 0x3f7fae }, true), new SphereGeometry(0.28, 18, 12).translate(10.7, 1.2, 1)).walec(b.zloto, 10.7, 0, 1, 0.16, 0.9, 0.04, 10).zderz(10.7, 1, 0.5, 0.5);
  b.miejsca['ambasador'] = [za]; b.miejsca['goscieAmbasadora'] = [goscie[0]!]; b.miejsca['straz'] = [stoi(-1.7, 19.8, 0), stoi(-1.5, 11, 0)]; b.miejsca['kuluary'] = [stoi(-2.7, 6.4, 1), stoi(-2, 6.8, 1 + PI)];
  for (const m of [...b.miejsca['straz'], ...b.miejsca['kuluary']]) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('program', 'Sala rozmów', 'Program wizyty', -8.2, 4.5, { x: -7.2, z: 6, kat: PI + 0.4 }, 2.2)
    .cel('ambasador', 'Gabinet ambasadora', 'Stosunki i plany wyjazdów', 8.2, 3.6, { x: 8.2, z: 5.2, kat: PI }, 2)
    .cel('wyjazd', 'Brama', 'Wróć do kraju albo jedź dalej', 0, 21, { x: 0, z: 19.6, kat: PI }, 1.8);
  b.napisy.push({ x: 0, z: 5, tekst: 'Hol' }, { x: -8.2, z: 6.6, tekst: 'Rozmowy' }, { x: 8.2, z: 6.4, tekst: 'Ambasador' }, { x: 0, z: 15.4, tekst: 'Podjazd' });
  return b.skoncz({ wejscie: { x: 0, z: 18.8, kat: PI }, gdzie: (x, z) => (z > Z ? Math.abs(x) < 20 && z < 21 : Math.abs(x) < 12 && z > 0), trasy: [[[1.3, 18.6], [1.3, 13.6], [6, 15], [1.3, 13.6]]], tlo: 0xbfd9ec, slonce: [12, 24, 26], zasieg: 28, sila: 1.6, niebo: 1.9, ziemia: 0x9a9a84 });
}
