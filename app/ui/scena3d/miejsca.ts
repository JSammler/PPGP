/** Kolejne miejsca do chodzenia: Sala Kolumnowa, hol Senatu, stołówka, Pałac Prezydencki i centrala partii. Wymiary w metrach. */
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type Material } from 'three';
import { Dom, type Redakcja, type Strefa } from './budynki.ts';
import type { Miejsce } from './ludzie.ts';
import { azur, drewno, godlo, kamien, litery, marmurRamki, marmurSenatu, medalion, orzelZBrazu, sztukateria, szyld, wykladzina, zlobki } from './tekstury.ts';
import { flagi, jasny, mat, obraz, polysk } from './wnetrza.ts';

const PI = Math.PI;
const stoi = (x: number, z: number, kat: number): Miejsce => ({ x, y: 0, z, kat, siedzi: false });
/** Wieniec świec na mosiężnej obręczy. */
function zyrandol(b: Dom, x: number, z: number, h: number, zwis = 1.3, r = 0.75): void {
  b.dodaj(b.mosiadz, new TorusGeometry(r, 0.03, 6, 28).rotateX(PI / 2).translate(x, h - zwis, z)).walec(b.mosiadz, x, h - zwis, z, 0.02, zwis, 0.02, 6);
  for (let i = 0; i < 12; i++) { const a = (i * PI) / 6; b.dodaj(b.lampa, new SphereGeometry(0.075, 8, 6).translate(x + Math.sin(a) * r, h - zwis + 0.1, z + Math.cos(a) * r)); }
}
/** Konferencja: mówca za mównicą, kamery i dziennikarze naprzeciw. Bez konferencji zostaje sama mównica. */
function konferencja(b: Dom, x: number, z: number, kat: number, redakcje: readonly Redakcja[], trwa: boolean, front: Material): void {
  const mowca = b.mowniczka(x, z, kat, redakcje, front);
  b.miejsca['mowca'] = trwa ? [mowca] : [];
  b.miejsca['dziennikarze'] = []; b.miejsca['operatorzy'] = [];
  if (!trwa) return;
  // Układ liczony od mównicy: `w` w głąb sali, `bok` w poprzek
  const p = (w: number, bok: number): [number, number] => [x + Math.sin(kat) * w + Math.cos(kat) * bok, z + Math.cos(kat) * w - Math.sin(kat) * bok];
  for (const bok of [-1.5, 1.5]) { const [kx, kz] = p(3.3, bok); const w = Math.atan2(x - kx, z - kz); b.kamera(kx, kz, w, 1.5, true); const [ox, oz] = p(4, bok * 1.1); b.miejsca['operatorzy'].push(stoi(ox, oz, w)); }
  for (const [w, bok] of [[2.4, -0.75], [2.6, 0.7], [3.7, 0.55], [3.5, -0.5]] as const) { const [dx, dz] = p(w, bok); b.miejsca['dziennikarze'].push(stoi(dx, dz, Math.atan2(x - dx, z - dz))); }
  for (const m of [...b.miejsca['operatorzy'], ...b.miejsca['dziennikarze']]) b.zderz(m.x, m.z, 0.3, 0.3);
}

// ---------- Sala Kolumnowa ----------

/** Według zdjęcia: biały przedsionek z flagami, ażurowe skrzydła z mosiądzu, a za nimi długa sala z kolumnami i dwoma rzędami stołów. */
export function salaKolumnowa(redakcje: readonly Redakcja[] = [], trwa = false): Strefa {
  const b = new Dom();
  const [X0, PROG, X1, Z, ZP, H] = [-15, 6, 12, 6.6, 5.6, 4.6];
  const [sciana, biala, posadzka, szara, kolumna, wzor, marmur] = [mat({ map: sztukateria('#f4f1e8', '#ebe7da', H), emissive: 0x22211d }), mat({ map: sztukateria('#f7f6f3', '#f0efec', H), emissive: 0x35363a }), mat({ map: marmurRamki(), emissive: 0x161616 }), mat({ map: kamien('#b9b5ab', [1.2, 1.2], 45, true) }), mat({ map: zlobki(), color: 0xffffff, emissive: 0x3a382f }), obraz(medalion(), true), mat({ map: kamien('#dedbd2', [2.2, 1.1], 15, true) })];
  b.biel.emissive.setHex(0x605f5c);
  // Sala
  b.podloga(szara, X0, -Z, PROG, Z).sufit(X0, -Z, PROG, Z, H).blok(marmur, 3, 0, 0, 5.4, 0.008, 5.4);
  b.dodaj(wzor, new CylinderGeometry(1.7, 1.7, 0.012, 40).translate(3, 0.006, 0));
  b.sciana('x', -Z, X0, PROG, H, sciana, [], null).sciana('x', Z, X0, PROG, H, sciana, [], null).sciana('z', X0, -Z, Z, H, sciana, [], null);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.slup(kolumna, 4.4 - i * 3, s * 5.35, H, 0.3).blok(b.bialy, 4.4 - i * 3, H - 0.3, s * 5.9, 0.5, 0.3, 1.3);
  for (let i = 0; i < 6; i++) { b.blok(b.lampa, 2.9 - i * 3, H - 0.04, 0, 0.9, 0.05, 2.2); for (const s of [-1, 1]) b.naScianie(b.szyba, 2.9 - i * 3, 2.5, s * (Z - 0.12), 1.5, 2.9, s > 0 ? PI : 0); }
  for (const x of [-11, -5]) zyrandol(b, x, 0, H, 1.1);
  // Dwa długie stoły wzdłuż ścian, krzesła zwrócone do środka
  b.miejsca['goscie'] = [];
  for (const s of [-1, 1]) {
    b.mebel(b.jasneDrewno, -6.2, 0.7, s * 3.1, 10.6, 0.06, 0.8).blok(b.drewno, -6.2, 0, s * 2.78, 10.5, 0.7, 0.06);
    for (let i = 0; i < 12; i++) { const x = -11 + i * 0.87; b.miejsca['goscie'].push(b.siedzenie('goscie', x, s * 3.82, s > 0 ? PI : 0)); b.blok(b.papier, x, 0.765, s * 3.2, 0.24, 0.012, 0.3); if (i % 2) b.walec(b.szyba, x + 0.35, 0.76, s * 3.05, 0.035, 0.2, 0.03, 8); }
  }
  // Prezydium na końcu sali, ekran i godło
  b.mebel(b.drewno, -13.2, 0, 0, 0.8, 0.76, 4.6).blok(b.jasneDrewno, -13.2, 0.76, 0, 0.9, 0.04, 4.7);
  b.miejsca['prezydium'] = [-1.5, 0, 1.5].map((z) => b.siedzenie('skora', -14.1, z, PI / 2));
  b.godloNa(X0 + 0.15, 3.3, 0, PI / 2, 1.1); flagi(b, [[-14.4, 0, -2.9, false], [-14.4, 0, 2.9, true]], 2.8, true);
  b.blok(b.czarny, X0 + 0.2, 1.5, 4.4, 0.1, 1.1, 1.8).naScianie(jasny(0x24405c), X0 + 0.26, 2.05, 4.4, 1.7, 1, PI / 2);
  konferencja(b, -10.4, 0, PI / 2, redakcje, trwa, obraz(godlo('#c8142e', '#d9a93a'), true));
  // Stół z materiałami organizacji społecznych
  b.mebel(b.jasneDrewno, 1.4, 0, -4.1, 2.4, 0.8, 0.7);
  for (let i = 0; i < 6; i++) b.blok([b.papier, b.szyba, mat({ color: 0x4d7a9a })][i % 3]!, 0.5 + i * 0.36, 0.8, -4.1, 0.24, 0.03 + (i % 3) * 0.03, 0.32);
  b.miejsca['stol'] = [stoi(1.4, -4.75, 0)];
  // Przedsionek
  b.podloga(posadzka, PROG, -ZP, X1, ZP).sufit(PROG, -ZP, X1, ZP, H - 0.5).blok(b.lampa, (PROG + X1) / 2, H - 0.56, 0, X1 - PROG - 1, 0.05, 2 * ZP - 1);
  b.sciana('z', PROG, -Z, Z, H, biala, [{ gdzie: 0, szer: 3.4, wys: 3.1, rama: marmur }], null).sciana('x', -ZP, PROG, X1, H, biala, [], null).sciana('x', ZP, PROG, X1, H, biala, [], null).sciana('z', X1, -ZP, ZP, H, biala, [{ gdzie: 0, szer: 2.6, wys: 2.8, zamkniete: true }], null);
  const skrzydlo = obraz(azur());
  for (const s of [-1, 1]) {
    // Rozsunięte skrzydła stoją płasko przy ścianie
    b.blok(b.mosiadz, PROG + 0.17, 0, s * 2.55, 0.1, 3.15, 1.6).naScianie(skrzydlo, PROG + 0.235, 1.57, s * 2.55, 1.5, 3.05, PI / 2).zderz(PROG + 0.17, s * 2.55, 0.14, 1.6);
    flagi(b, [3.45, 3.95, 4.45, 4.95].map((z, i) => [PROG + 0.5 + i * 0.12, 0, s * z, (i % 2 === 0) !== (s > 0)] as const).concat([[PROG + 1.6, 0, s * 5.1, s > 0]]), 2.75, true);
    b.zderz(PROG + 0.65, s * 4.3, 0.7, 2).zderz(PROG + 1.6, s * 5.1, 0.5, 0.5);
  }
  b.miejsca['kuluary'] = trwa ? [stoi(9.6, 3.2, 2.6), stoi(9.9, 2.4, 2.6 + PI)] : [];
  for (const m of b.miejsca['kuluary']) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('konferencja0', 'Mównica w Sali Kolumnowej', trwa ? 'Posłuchaj marszałka Sejmu' : 'Sprawdź, kto dziś występuje', -10.1, 0, { x: -8.9, z: trwa ? -1.1 : 0, kat: -PI / 2 }, 2.1)
    .cel('narada', 'Stół prezydialny', 'Zwołaj naradę klubu', -13.2, -2, { x: -12.1, z: -1.9, kat: -PI / 2 }, 1.5)
    .cel('wysluchanie', 'Wysłuchanie publiczne', 'Porozmawiaj z organizacjami', 1.4, -3.9, { x: 1.4, z: -2.8, kat: PI }, 1.7)
    .cel('drzwi', 'Wyjście', 'Wróć do holu', X1, 0, { x: X1 - 1.4, z: 0, kat: -PI / 2 }, 1.8);
  b.napisy.push({ x: -12.4, z: 4.4, tekst: 'Prezydium' }, { x: 1.4, z: -2.4, tekst: 'Organizacje' }, { x: 9.4, z: 0.4, tekst: 'Flagi' }, { x: -7, z: 0.4, tekst: 'Konferencje' });
  return b.skoncz({ wejscie: { x: X1 - 1.4, z: 0, kat: -PI / 2 }, gdzie: (x, z) => x > X0 && x < X1 && Math.abs(z) < (x > PROG ? ZP : Z), trasy: [[[8, 1], [3.4, 1], [0.6, 1.4], [-4.6, 1.4], [0.6, 1.4], [3.4, 1]]], zasieg: 16, srodek: -1.5, sila: 0.7, niebo: 2.1 });
}

// ---------- Hol Senatu ----------

/** Według zdjęcia: biała ściana z orłem z brązu, rząd flag, drzwi marszałka i marmurowa krata na posadzce. */
export function holSenatu(redakcje: readonly Redakcja[] = [], trwa = false): Strefa {
  const b = new Dom();
  const [X, Z, H, GL] = [9, 9, 4.4, -6.4];
  b.stolarka = polysk({ map: drewno('#2a1c17', 3) }); b.plycina = polysk({ map: drewno('#38251e', 8) });
  const [biala, kremowa, posadzka, stopien, parkiet, granat, kolumna] = [mat({ map: sztukateria('#f6f6f5', '#f1f1f1', H), emissive: 0x35363a }), mat({ color: 0xefe8d8 }), mat({ map: marmurSenatu(), emissive: 0x181818 }), mat({ map: kamien('#d6d5cf', [2.4, 1.2], 27, true) }), mat({ map: drewno('#9a6b43', 21) }), mat({ map: wykladzina('#35456f') }), mat({ map: zlobki(), emissive: 0x33312a })];
  const gladka = mat({ color: 0xf5f5f4, emissive: 0x35363a });
  b.biel.emissive.setHex(0x66666a);
  b.podloga(posadzka, -X, 0, X, Z).sufit(-X, 0, X, Z, H);
  b.sciana('x', 0, -X, X, H, gladka, [{ gdzie: -5.6, szer: 1.8, wys: 2.6, skrzydla: -1 }], null).sciana('x', Z, -X, X, H, biala, [{ gdzie: -3.4, szer: 2, wys: 2.6, zamkniete: true }], null).sciana('z', -X, 0, Z, H, biala, [], null).sciana('z', X, 0, Z, H, biala, [{ gdzie: 5, szer: 2.6, wys: 3, zamkniete: true, rama: stopien }], null);
  for (const [y, w] of [[0.16, 0.05], [3.75, 0.09]] as const) b.blok(b.bialy, 1.6, y, 0.12, 12, w, 0.06);
  // Napisy z metalu, orzeł i flagi
  b.naScianie(obraz(litery(['MARSZAŁEK SENATU RP']), true), -5.6, 3.05, 0.13, 2.6, 0.33, 0).naScianie(obraz(orzelZBrazu(), true), 2.6, 3.66, 0.17, 0.92, 1.08, 0).naScianie(obraz(litery(['SENAT', 'RZECZYPOSPOLITEJ', 'POLSKIEJ']), true), 2.6, 2.7, 0.13, 2.3, 0.86, 0);
  flagi(b, [-2.6, -1.2, 0.2, 1.6, 3.6, 5, 6.4, 7.8].map((x, i) => [x, 0, 0.55, i % 2 === 1] as const), 2.5, true); b.zderz(2.6, 0.5, 11, 0.7);
  for (const x of [-4.5, 0, 4.5]) b.blok(b.lampa, x, H - 0.04, 5, 2.4, 0.05, 1.1);
  for (const z of [2.4, 7.6]) b.slup(kolumna, 8.45, z, H, 0.26);
  b.blok(stopien, 8.8, 3.1, 5, 0.3, 0.5, 3.4).tabliczka('SALA POSIEDZEŃ SENATU', '#2c3d72', 8.62, 3.36, 5, -PI / 2, 2.2);
  for (const x of [0.4, 3.6, 6.6]) b.naScianie(b.szyba, x, 2.4, Z - 0.12, 1.6, 2.7, PI);
  b.kwiat(-8.3, 0.7, 1.8).kwiat(-8.3, 8.3, 1.8).obrazek(2, -X + 0.16, 2.1, 5, PI / 2, 2.2).obrazek(0, -X + 0.16, 2.1, 2.2, PI / 2, 1.6).mebel(b.stolarka, -8.6, 0, 5, 0.5, 0.45, 2.4);
  konferencja(b, 2.6, 1.75, 0, redakcje, trwa, obraz(godlo('#7a5a36', '#d9a93a'), true));
  // Gabinet marszałka Senatu
  b.podloga(parkiet, -X, GL, 1, 0).sufit(-X, GL, 1, 0, 3.5).blok(granat, -3, 0, -3.4, 6.4, 0.015, 4).blok(b.lampa, -3, 3.44, -3, 2, 0.05, 0.9);
  b.sciana('x', GL, -X, 1, 3.5, kremowa).sciana('z', -X, GL, 0, 3.5, kremowa).sciana('z', 1, GL, 0, 3.5, kremowa);
  const { za, goscie } = b.biurko(-2.6, -4.4, 1, 2.4);
  b.godloNa(-2.6, 2.7, GL + 0.14, 0).regalNa(0.66, -2.6, -PI / 2, 2.6).kwiat(0.4, -5.8).kwiat(-8.4, -5.8).kanapa(mat({ color: 0x33405e }, true), -8.3, -3.6, PI / 2, 2.2).mebel(b.jasneDrewno, -7.2, 0, -3.6, 0.6, 0.42, 1.1);
  flagi(b, [[-4.2, 0, GL + 0.55, false], [-1, 0, GL + 0.55, true]], 2.3, true);
  for (const x of [-7, -5.4]) b.naScianie(b.szyba, x, 2.05, GL + 0.13, 1.3, 2, 0);
  // W czasie konferencji fotel w gabinecie jest pusty
  b.miejsca['marszalek1'] = trwa ? [] : [za];
  b.miejsca['doradcy'] = [goscie[0]!];
  b.miejsca['kuluary'] = trwa ? [stoi(-6.4, 6.6, 0.8), stoi(-5.7, 7.2, 0.8 + PI)] : [];
  b.miejsca['straz'] = [stoi(8.3, 6.9, -PI / 2)];
  for (const m of [...b.miejsca['kuluary'], ...b.miejsca['straz']]) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('senat', 'Sala posiedzeń Senatu', 'Wejdź na salę', X, 5, { x: 7.4, z: 5, kat: -PI / 2 }, 2)
    .cel('marszalek1', 'Gabinet marszałka Senatu', 'Porządek obrad i rozmowa', -2.6, -3.3, { x: -2.6, z: -1.6, kat: PI }, 2.2)
    .cel('konferencja1', 'Mównica przed flagami', trwa ? 'Posłuchaj marszałka Senatu' : 'Sprawdź, kto dziś występuje', 2.6, 2, { x: trwa ? 1.3 : 2.6, z: 3.3, kat: PI }, 2)
    .cel('drzwi', 'Wyjście', 'Wróć do głównego holu', -3.4, Z, { x: -3.4, z: Z - 1.4, kat: PI }, 1.7);
  b.napisy.push({ x: -4, z: -1.2, tekst: 'Marszałek' }, { x: 2.6, z: 5.6, tekst: 'Hol Senatu' }, { x: 11.4, z: 5.3, tekst: 'Sala' });
  return b.skoncz({ wejscie: { x: -3.4, z: Z - 1.4, kat: PI - 0.45 }, gdzie: (x, z) => x > -X && x < X && z < Z && (z > 0 || (x < 1 && z > GL)), trasy: [[[-6.6, 2.4], [-6.6, 5.4], [6.6, 7.2], [-6.6, 5.4]]], zasieg: 12, sila: 0.7, niebo: 2.1 });
}

// ---------- Stołówka ----------

export const STOLIKOW = 12;
/** Według zdjęcia: kremowa sala z rzędem filarów, okrągłe lampy z żarówkami, szare blaty, czarne krzesła i okienko kuchni po prawej. */
export function stolowka(): Strefa {
  const b = new Dom();
  const [X, Z0, Z1, H, FIL] = [11.5, -6.5, 6, 4.2, -1.3];
  const [sciana, plytki, blat, sok, zupa, chleb, firana, zaslona, niebieska, kuchnia, stal, kinkiet] = [mat({ color: 0xefe9cf, emissive: 0x1f1d14 }), mat({ map: kamien('#cdbfa8', [0.6, 0.6], 14, true) }), mat({ map: kamien('#a9a7a4', [3, 3], 61, true) }), mat({ color: 0xd9822b }), mat({ color: 0xb8432c }), mat({ color: 0xc08a4a }), mat({ color: 0xf4f6fa, emissive: 0x4a4d55, transparent: true, opacity: 0.82 }), mat({ color: 0xb7aa95 }), mat({ color: 0xb9bfc7 }), mat({ color: 0xf3efe6, emissive: 0x3a3833 }), polysk({ color: 0xb9bdc0, specular: 0xffffff }), jasny(0xffe6b0)];
  b.biel.emissive.setHex(0x55534c);
  b.podloga(plytki, -X, Z0, X, Z1).sufit(-X, Z0, X, Z1, H);
  b.sciana('x', Z1, -X, X, H, sciana, [], null).sciana('z', -X, Z0, Z1, H, sciana, [], null).sciana('z', X, Z0, Z1, H, sciana, [{ gdzie: 1, szer: 2, wys: 2.6, zamkniete: true }], null);
  // Belki, filary z kinkietami i okna z firanami
  for (let i = 0; i < 6; i++) {
    const x = 9.2 - i * 3.7;
    b.blok(b.bialy, x, H - 0.34, (Z0 + Z1) / 2, 0.5, 0.34, Z1 - Z0).blok(sciana, x, 0, FIL, 0.75, H, 0.75).zderz(x, FIL, 0.75, 0.75, true).blok(sciana, x, 0, Z1 - 0.2, 0.7, H, 0.4);
    for (const s of [-1, 1]) b.blok(b.mosiadz, x, 2.35, FIL + s * 0.42, 0.42, 0.2, 0.12).blok(kinkiet, x, 2.38, FIL + s * 0.45, 0.34, 0.14, 0.12);
    if (i === 5) continue;
    const o = x - 1.85;
    b.naScianie(b.szyba, o, 2.15, Z1 - 0.12, 1.9, 3.1, PI).naScianie(firana, o, 2.1, Z1 - 0.2, 2.2, 3.7, PI);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.walec(zaslona, o + s * (1.12 + k * 0.09), 0.1, Z1 - 0.26, 0.055, 3.75, 0.05, 7);
    b.blok(b.czarny, o, 0, Z1 - 0.34, 1.5, 0.8, 0.2).blok(b.mosiadz, o, 0.1, Z1 - 0.46, 1.3, 0.6, 0.02).blok(blat, o, 0.8, Z1 - 0.36, 1.6, 0.05, 0.34);
  }
  b.blok(b.bialy, 0, H - 0.4, FIL, 2 * X, 0.4, 0.6).zderz(0, Z1 - 0.3, 2 * X, 0.4);
  // Lampy: obręcz z żarówkami na trzech łańcuszkach
  const obrecz = mat({ color: 0x6b5836, emissive: 0x2a200e });
  const lampa = (x: number, z: number, r: number): void => {
    const y = H - 1.25;
    b.dodaj(obrecz, new CylinderGeometry(r, r, 0.17, 32, 1, true).translate(x, y, z)).dodaj(b.mosiadz, new TorusGeometry(r, 0.018, 5, 32).rotateX(PI / 2).translate(x, y + 0.09, z)).dodaj(b.mosiadz, new TorusGeometry(r, 0.018, 5, 32).rotateX(PI / 2).translate(x, y - 0.09, z)).walec(obrecz, x, y + 0.5, z, 0.028, H - y - 0.5, 0.028, 8).walec(b.bialy, x, H - 0.05, z, 0.3, 0.05, 0.3, 20);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.4; b.pret(b.mosiadz, [x + Math.sin(a) * r, y + 0.08, z + Math.cos(a) * r], [x, y + 0.55, z], 0.008, 4); }
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; b.dodaj(b.lampa, new SphereGeometry(0.062, 8, 6).translate(x + Math.sin(a) * r * 0.78, y - 0.07, z + Math.cos(a) * r * 0.78)); }
    b.dodaj(b.lampa, new SphereGeometry(r * 0.4, 14, 6, 0, 2 * PI, PI / 2, PI / 2).scale(1, 0.4, 1).translate(x, y - 0.03, z));
  };
  for (const x of [7.3, 3.6, -0.1, -3.8, -7.5]) lampa(x, 2.5, 0.52);
  for (const x of [5.5, -5.6]) lampa(x, -3.9, 0.34);
  // Koniec sali: szaroniebieskie pole z telewizorem
  b.blok(b.bialy, -X + 0.13, 0.95, 2.6, 0.06, 2.7, 5).blok(niebieska, -X + 0.17, 1.03, 2.6, 0.06, 2.54, 4.84).blok(b.czarny, -X + 0.27, 1.7, 3.4, 0.08, 0.72, 1.24).naScianie(jasny(0x3a5f9a), -X + 0.32, 2.06, 3.4, 1.16, 0.64, PI / 2).naScianie(jasny(0xb3323a), -X + 0.325, 1.82, 3.4, 1.16, 0.12, PI / 2);
  b.mebel(b.drewno, -X + 0.45, 0, 2.6, 0.5, 0.85, 3.4);
  // Okienko kuchni
  const [K0, K1] = [-4.4, 4.4];
  b.sciana('x', Z0, -X, K0, H, sciana, [], null).sciana('x', Z0, K1, X, H, sciana, [], null).blok(sciana, 0, 2.7, Z0, K1 - K0, H - 2.7, 0.2).zderz(0, Z0, K1 - K0, 0.2, true);
  b.podloga(b.bialy, K0, Z0 - 3, K1, Z0).blok(kuchnia, 0, 0, Z0 - 3, K1 - K0, 2.8, 0.1).blok(b.lampa, 0, 2.72, Z0 - 1.5, 6, 0.04, 1.4).blok(kuchnia, 0, 2.76, Z0 - 1.5, K1 - K0, 0.06, 3); for (const x of [K0, K1]) b.blok(kuchnia, x, 0, Z0 - 1.5, 0.1, 2.8, 3);
  b.blok(stal, -2.4, 0, Z0 - 2.5, 2.4, 0.9, 0.8).blok(stal, -2.4, 1.9, Z0 - 2.5, 1.8, 0.6, 0.9).blok(stal, 1.8, 0, Z0 - 2.5, 3, 0.9, 0.8).blok(b.czarny, 2.4, 0.9, Z0 - 2.5, 0.7, 0.5, 0.5);
  b.mebel(blat, 0, 0, -5.2, K1 - K0, 0.95, 0.75).blok(stal, 0, 0.95, -5.2, K1 - K0 + 0.1, 0.05, 0.85).blok(mat({ color: 0xcfe3e6, transparent: true, opacity: 0.32 }), -1, 1, -5, 5.6, 0.42, 0.03).blok(stal, -1, 1.42, -5.1, 5.7, 0.03, 0.4).blok(b.lampa, -1, 1.39, -5.1, 5.5, 0.02, 0.1);
  for (let i = 0; i < 7; i++) { const x = -3.5 + i * 0.8; b.walec(stal, x, 1, -5.25, 0.24, 0.07, 0.27, 16).walec([zupa, chleb, b.zielen, sok][i % 4]!, x, 1.06, -5.25, 0.22, 0.03, 0.22, 16); }
  for (let i = 0; i < 9; i++) b.walec(b.bialy, 2.5 + (i % 3) * 0.28, 1, -5.3 + Math.floor(i / 3) * 0.2, 0.1, 0.05 + (i % 4) * 0.05, 0.12, 12);
  b.tabliczka('DANIE DNIA: PIEROGI', '#2c3a30', -1.6, 3.15, Z0 + 0.13, 0, 2.6).tabliczka('KOMPOT 6 ZŁ', '#2c3a30', 2.2, 3.15, Z0 + 0.13, 0, 1.8);
  b.zderz(0, -6.05, K1 - K0, 0.9);
  b.miejsca['bufet'] = [-2.4, 1.6].map((x) => stoi(x, -5.95, 0));
  b.miejsca['kolejka'] = [-3.2, 1.4].map((x) => stoi(x, -4.35, PI)); for (const m of b.miejsca['kolejka']) b.zderz(m.x, m.z, 0.3, 0.3);
  // Stoliki: trzy zajęte krzesła i jedno wolne. Środkiem biegnie przejście
  for (let i = 0; i < STOLIKOW; i++) {
    const [x, dalszy] = [7.9 - (i % 6) * 3.1, i < 6];
    const z = dalszy ? 4.1 : 0.9;
    b.mebel(blat, x, 0.72, z, 0.85, 0.05, 1.7).walec(b.zelazo, x, 0, z, 0.05, 0.72, 0.05, 8).blok(b.zelazo, x, 0, z, 0.5, 0.03, 0.5);
    b.miejsca[`stolik/${i}`] = [b.siedzenie('bistro', x - 0.72, z - 0.42, PI / 2), b.siedzenie('bistro', x - 0.72, z + 0.42, PI / 2), b.siedzenie('bistro', x + 0.72, z + (dalszy ? 0.42 : -0.42), -PI / 2)];
    b.siedzenie('bistro', x + 0.72, z - (dalszy ? 0.42 : -0.42), -PI / 2);
    for (const [k, [dx, dz]] of ([[-0.24, -0.42], [-0.24, 0.42], [0.24, dalszy ? 0.42 : -0.42]] as const).entries()) b.walec(b.bialy, x + dx, 0.77, z + dz, 0.12, 0.015, 0.14, 14).walec([chleb, zupa, b.zielen][(i + k) % 3]!, x + dx, 0.785, z + dz, 0.09, 0.02, 0.08, 10).walec([sok, b.szyba][(i + k) % 2]!, x + dx * 0.5, 0.77, z + dz + 0.2, 0.035, 0.12, 0.04, 8);
    b.walec(b.bialy, x, 0.77, z - 0.05, 0.025, 0.08, 0.02, 8).walec(b.bialy, x + 0.06, 0.77, z - 0.05, 0.025, 0.08, 0.02, 8);
    b.cel(`stolik/${i}`, `Stolik ${i + 1}`, 'Dosiądź się', x, z, { x: x + 0.5, z: 2.5, kat: dalszy ? 0 : PI }, 1.85);
  }
  // Puste stoły za filarami
  for (const x of [8.6, 6, -6.4, -9]) { b.mebel(blat, x, 0.72, -3.6, 0.85, 0.05, 1.5).walec(b.zelazo, x, 0, -3.6, 0.05, 0.72, 0.05, 8).blok(b.zelazo, x, 0, -3.6, 0.5, 0.03, 0.5); for (const s of [-1, 1]) for (const dz of [-0.38, 0.38]) b.siedzenie('bistro', x + s * 0.72, -3.6 + dz, (-s * PI) / 2); }
  b.kwiat(5.1, -5.9, 1.3).kwiat(-10.8, -5.8, 1.7).kwiat(10.8, 5, 1.7);
  b.cel('bufet', 'Lada', 'Posłuchaj plotek przy ladzie', -0.9, -5, { x: -0.9, z: -3.7, kat: PI }, 1.7)
    .cel('drzwi', 'Wyjście', 'Wróć do holu', X, 1, { x: X - 1.3, z: 1.4, kat: -PI / 2 }, 1.7);
  b.napisy.push({ x: 0, z: -5.7, tekst: 'Lada' }, { x: 12.8, z: 1.3, tekst: 'Hol' });
  return b.skoncz({ wejscie: { x: X - 1.3, z: 2.2, kat: -PI / 2 - 0.12 }, gdzie: (x, z) => Math.abs(x) < X && z > Z0 && z < Z1, trasy: [[[9.8, 2.5], [-9.6, 2.5]], [[4.2, -2.4], [-4.4, -2.4]]], zasieg: 13, sila: 0.75, niebo: 2.05, slonce: [4, 16, 12] });
}

// ---------- Pałac Prezydencki ----------

/** Hol z czerwonym chodnikiem, po lewej gabinet głowy państwa, po prawej kancelaria. */
export function palacPrezydencki(tytul: string): Strefa {
  const b = new Dom();
  const [H, Z] = [5, 10];
  const [kremowa, zolta, zielona, marmur, dywan, parkiet, bialyMarmur, chodnik, blekit] = [mat({ map: sztukateria('#f7f2e4', '#f1e8d0', H) }), mat({ map: sztukateria('#f3e6bd', '#eed9a0', H) }), mat({ map: sztukateria('#dfe6da', '#cfdacb', H) }), mat({ map: kamien('#e4dccb', [1.4, 1.4], 9, true) }), mat({ map: wykladzina('#a01c2c') }), mat({ map: drewno('#a8743f', 23) }), mat({ map: zlobki(), color: 0xffffff, emissive: 0x4a463c }), mat({ map: wykladzina('#7d2230') }), mat({ map: wykladzina('#3d5a7d') })];
  b.biel.emissive.setHex(0x55524a);
  b.podloga(marmur, -6, 0, 6, Z).sufit(-6, 0, 6, Z, H).blok(dywan, 0, 0, 5.4, 2, 0.012, 9).podloga(parkiet, -18, 0, -6, Z).sufit(-18, 0, -6, Z, H).podloga(parkiet, 6, 0, 17, Z).sufit(6, 0, 17, Z, H);
  b.sciana('x', 0, -18, -6, H, zolta, [], null).sciana('x', 0, -6, 6, H, kremowa, [], null).sciana('x', 0, 6, 17, H, zielona, [], null).sciana('x', Z, -18, -6, H, zolta, [], null).sciana('x', Z, -6, 6, H, kremowa, [{ gdzie: 0, szer: 2.8, wys: 3.2, zamkniete: true }], null).sciana('x', Z, 6, 17, H, zielona, [], null);
  b.sciana('z', -18, 0, Z, H, zolta, [], null).sciana('z', 17, 0, Z, H, zielona, [], null);
  for (const [x, s] of [[-6, -1], [6, 1]] as const) b.sciana('z', x, 0, Z, H, kremowa, [{ gdzie: 6.6, szer: 2, wys: 2.9, skrzydla: s }], null);
  for (const s of [-1, 1]) { for (const z of [2, 4.6, 8.8]) b.slup(bialyMarmur, s * 4.3, z, H, 0.32); b.kwiat(s * 5.3, 0.7, 1.9); }
  zyrandol(b, 0, 5, H, 1.4, 0.9); zyrandol(b, -12, 5, H, 1.3, 0.8); zyrandol(b, 11.5, 5, H, 1.3, 0.7);
  b.godloNa(0, 3.3, 0.14, 0, 1.4).tabliczka(tytul, '#7a1f2b', 0, 2, 0.14, 0, 2.6); flagi(b, [[-2.6, 0, 0.6, false], [-1.7, 0, 0.6, false], [1.7, 0, 0.6, false], [2.6, 0, 0.6, true]], 2.9, true);
  b.tabliczka('GABINET', '#7a1f2b', -5.86, 3.4, 6.6, PI / 2, 1.6).tabliczka('KANCELARIA', '#2c3d72', 5.86, 3.4, 6.6, -PI / 2, 1.7);
  // Gabinet: biurko, portrety, para foteli do rozmowy przy kominku
  b.blok(chodnik, -12, 0, 4.8, 8, 0.015, 6);
  const { za, goscie } = b.biurko(-12, 2.6, 1, 2.9);
  b.godloNa(-12, 3.3, 0.14, 0, 1.1).obrazek(0, -15.4, 2.6, 0.15, 0, 2).obrazek(2, -8.4, 2.6, 0.15, 0, 2); flagi(b, [[-13.6, 0, 0.7, false], [-14.1, 0, 0.7, false], [-10.4, 0, 0.7, false], [-9.9, 0, 0.7, true]], 2.8, true);
  b.mebel(marmur, -17.6, 0, 5, 0.6, 1.25, 2.2).blok(b.czarny, -17.28, 0, 5, 0.05, 0.85, 1.3).blok(b.zloto, -17.6, 1.25, 5, 0.7, 0.05, 2.4).obrazek(1, -17.86, 2.6, 5, PI / 2, 1.8);
  const fotel = mat({ color: 0xc9b487 }, true);
  b.kanapa(fotel, -15.6, 3.6, 0, 1.1).kanapa(fotel, -15.6, 6.4, PI, 1.1).mebel(b.jasneDrewno, -15.6, 0, 5, 0.8, 0.5, 0.8).walec(b.zloto, -15.6, 0.5, 5, 0.1, 0.18, 0.06, 12);
  for (const x of [-15.2, -12, -8.8]) b.naScianie(b.szyba, x, 2.7, Z - 0.13, 1.7, 3, PI);
  // Kancelaria: ministrowie przy biurkach i stół z dokumentami do podpisu
  b.blok(blekit, 11.5, 0, 4.6, 8, 0.015, 5.4);
  const biurka = [b.biurko(9, 2.5, 1, 2), b.biurko(14, 2.5, 1, 2)];
  const narada = b.stol(11.7, 7, 3.6, 1.2, 'x', 5);
  b.regalNa(11.5, 0.34, 0, 2.2).regalNa(16.66, 4.6, -PI / 2, 2.4).kwiat(16.3, 9.2, 1.7).obrazek(1, 14, 2.8, 0.15, 0, 1.5).obrazek(0, 9, 2.8, 0.15, 0, 1.5);
  for (const x of [8.8, 11.6, 14.4]) b.naScianie(b.szyba, x, 2.7, Z - 0.13, 1.6, 3, PI);
  b.miejsca['glowa'] = [za]; b.miejsca['kancelaria'] = [...biurka.map((x) => x.za), ...narada, goscie[1]!];
  b.miejsca['straz'] = [stoi(-1.9, 8.9, PI), stoi(1.9, 8.9, PI)]; b.miejsca['kuluary'] = [stoi(-2.7, 3.4, 1.2), stoi(-1.9, 3.7, 1.2 + PI)];
  for (const m of [...b.miejsca['straz'], ...b.miejsca['kuluary']]) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('audiencja', 'Gabinet prezydencki', 'Poproś o podpis albo o weto', -12, 4, { x: -12, z: 5.8, kat: PI }, 2.5)
    .cel('kancelariaGlowy', 'Kancelaria', 'Ambasadorowie i drugi podpis', 9, 3.6, { x: 9, z: 5, kat: PI }, 1.9)
    .cel('wyjazd', 'Wyjście z pałacu', 'Wróć na plac albo jedź dalej', 0, Z, { x: 0, z: Z - 1.3, kat: PI }, 1.8);
  b.napisy.push({ x: -12, z: 5.2, tekst: 'Gabinet' }, { x: 11.5, z: 4.6, tekst: 'Kancelaria' }, { x: 0, z: 5, tekst: 'Hol' });
  return b.skoncz({ wejscie: { x: 0, z: 8.4, kat: PI }, gdzie: (x, z) => x > -18 && x < 17 && z > 0 && z < Z, trasy: [[[1.2, 7.8], [1.2, 2.6]], [[-2, 6.6], [-8.2, 6.6]]], zasieg: 20, sila: 0.85, niebo: 2.05 });
}

// ---------- Centrala partii ----------

/** Biuro partii: sztab przy biurkach, sala zarządu za szybą, gabinet lidera i kąt prasowy z szyldem. */
export function centrala(moja: { skrot: string; nazwa: string; kolor: string }, napis: string, redakcje: readonly Redakcja[]): Strefa {
  const b = new Dom();
  const [H, Z] = [3.3, 9.6];
  const [sciana, barwa, wykl, podl, szklo] = [mat({ color: 0xf1efe9 }), mat({ color: moja.kolor }), mat({ map: wykladzina('#74797f') }), mat({ map: drewno('#b98d5f', 19) }), mat({ color: 0xbfd6dc, transparent: true, opacity: 0.28 })];
  const znak = obraz(szyld(moja.skrot, moja.nazwa, moja.kolor, napis));
  b.podloga(wykl, -4, 0, 6, Z).podloga(podl, -12, 0, -4, Z).podloga(podl, 6, 0, 14, Z).sufit(-12, 0, 14, Z, H);
  b.sciana('x', 0, -12, 14, H, sciana, [], null).sciana('x', Z, -12, 14, H, sciana, [{ gdzie: 1, szer: 1.8, wys: 2.5, zamkniete: true }], null).sciana('z', -12, 0, Z, H, sciana, [], null).sciana('z', 14, 0, Z, H, sciana, [], null);
  // Sala zarządu za szybą
  for (const [a, c] of [[0, 5.6], [7.2, Z]] as const) b.blok(b.bialy, -4, 0, (a + c) / 2, 0.12, 0.9, c - a).blok(szklo, -4, 0.9, (a + c) / 2, 0.05, 1.9, c - a).blok(b.bialy, -4, 2.8, (a + c) / 2, 0.12, H - 2.8, c - a).zderz(-4, (a + c) / 2, 0.2, c - a);
  b.blok(b.bialy, -4, 2.8, 6.4, 0.12, H - 2.8, 1.6);
  b.miejsca['zarzad'] = b.stol(-8.2, 4.8, 1.7, 5.4, 'z', 11, 'skora');
  b.naScianie(znak, -11.86, 1.9, 4.8, 1.7, 1.7, PI / 2).blok(b.czarny, -8.2, 1.35, 0.16, 2.2, 1.25, 0.07).naScianie(jasny(0x24405c), -8.2, 1.97, 0.2, 2.1, 1.15, 0).kwiat(-11.4, 0.7).kwiat(-11.4, 9);
  for (const [i, h] of [0.5, 0.75, 0.42, 0.9, 0.66].entries()) b.naScianie([barwa, b.lampa][i % 2]!, -8.9 + i * 0.35, 1.5 + h / 2, 0.21, 0.2, h, 0);
  // Prawa strona: gabinet lidera i kąt prasowy
  b.sciana('z', 6, 0, Z, H, sciana, [{ gdzie: 3.2, szer: 1.5, wys: 2.4, skrzydla: 1 }, { gdzie: 7.6, szer: 2, wys: 2.5 }], null).sciana('x', 5.2, 6, 14, H, sciana, [], null);
  const { za, goscie } = b.biurko(10.4, 1.9, 1, 2.3);
  b.blok(mat({ map: wykladzina('#4a5568') }), 10.4, 0, 2.6, 5.6, 0.015, 4).naScianie(znak, 10.4, 2.15, 0.13, 1.2, 1.2, 0).regalNa(13.66, 2.6, -PI / 2, 2.6).kwiat(6.7, 0.7).kwiat(13.4, 4.7).obrazek(1, 8, 2, 0.15, 0, 1.3);
  b.blok(barwa, 10.4, 0.2, 5.36, 5, 2.7, 0.06); for (const x of [8.7, 10.4, 12.1]) b.naScianie(znak, x, 1.95, 5.4, 1.2, 1.2, 0);
  b.miejsca['rzecznik'] = [b.mowniczka(10.4, 6.5, 0, redakcje, znak)];
  for (const x of [9.2, 11.6]) b.kamera(x, 8.8, Math.atan2(10.4 - x, -2.3), 1.45, true);
  // Sztab
  const biurka = [b.biurko(-1.9, 2.3, 1, 1.9), b.biurko(3.4, 2.3, 1, 1.9), b.biurko(-1.9, 6, 1, 1.9)];
  b.naScianie(znak, 1, 2.05, 0.13, 1.5, 1.5, 0); for (const s of [-1, 1]) b.blok(barwa, 1 + s * 3, 0.9, 0.13, 2.6, 1.7, 0.03).blok(b.papier, 1 + s * 3, 1.05, 0.16, 2.3, 1.4, 0.02);
  for (let i = 0; i < 14; i++) b.blok([barwa, b.zloto, b.szyba][i % 3]!, (i < 7 ? -2.9 : 3.1) + (i % 7) * 0.31, 1.25 + ((i * 5) % 4) * 0.26, 0.19, 0.2, 0.18, 0.015);
  // Pudła z ulotkami i kuchenka
  for (const [x, y, z] of [[5.3, 0, 5], [5.3, 0.36, 5], [5.25, 0, 5.6], [4.7, 0, 5.1]] as const) b.dodaj(b.jasneDrewno, new BoxGeometry(0.5, 0.35, 0.4).translate(x, y + 0.175, z)); b.zderz(5.1, 5.3, 1.1, 1.1);
  b.mebel(b.bialy, -2.6, 0, 9.2, 2, 0.9, 0.6).blok(b.czarny, -3, 0.9, 9.2, 0.35, 0.4, 0.35).walec(b.bialy, -2.3, 0.9, 9.2, 0.05, 0.1, 0.05, 10).kwiat(5.4, 9, 1.5);
  for (const x of [-10, -6.4, 3.6, 8, 11.6]) b.naScianie(b.szyba, x, 1.9, Z - 0.13, 1.5, 1.9, PI);
  for (const [x, z] of [[-8.2, 4.8], [1, 3], [1, 7], [10.4, 2.6], [10.4, 7.4]] as const) b.blok(b.lampa, x, H - 0.05, z, 1.7, 0.05, 0.7);
  b.miejsca['sztab'] = biurka.map((x) => x.za); b.miejsca['wolontariusze'] = [stoi(4.2, 4.5, 2.2), stoi(-1.3, 8.5, -2.4), biurka[1]!.goscie[0]!]; for (const m of b.miejsca['wolontariusze'].slice(0, 2)) b.zderz(m.x, m.z, 0.3, 0.3);
  b.miejsca['lider'] = [za]; b.miejsca['goscieLidera'] = [goscie[0]!];
  b.cel('biurko', 'Gabinet lidera', 'Usiądź do dokumentów', 10.4, 3.1, { x: 10.4, z: 4.3, kat: PI }, 2)
    .cel('zarzad', 'Sala zarządu', 'Zwołaj naradę', -7, 6.6, { x: -5.7, z: 6.4, kat: -PI / 2 }, 1.8)
    .cel('sztab', 'Sztab', 'Zaplanuj działania', 3.4, 3.5, { x: 2.2, z: 4.4, kat: 2.3 }, 1.8)
    .cel('teren', 'Tablica struktur', 'Zobacz partię w terenie', -1.9, 0.6, { x: 0.2, z: 1.3, kat: -PI / 2 - 0.4 }, 2.3)
    .cel('prasa', 'Kąt prasowy', 'Biuro prasowe i linia przekazu', 10.4, 6.9, { x: 10.4, z: 8, kat: PI }, 1.6)
    .cel('wyjazd', 'Wyjście z centrali', 'Wróć na plac albo jedź dalej', 1, Z, { x: 1, z: Z - 1.3, kat: PI }, 1.7);
  b.napisy.push({ x: -8.2, z: 8.6, tekst: 'Zarząd' }, { x: 1, z: 5.2, tekst: 'Sztab' }, { x: 9, z: 4.6, tekst: 'Lider' }, { x: 7.8, z: 6.4, tekst: 'Prasa' });
  return b.skoncz({ wejscie: { x: 1, z: 8.2, kat: PI }, gdzie: (x, z) => x > -12 && x < 14 && z > 0 && z < Z, trasy: [[[1, 7.4], [1, 3.4], [2.4, 4.6], [1, 3.4]]], zasieg: 15, srodek: 1, sila: 0.85, niebo: 2.05 });
}
