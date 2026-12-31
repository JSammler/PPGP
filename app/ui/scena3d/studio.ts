/** Studio telewizyjne: stół prowadzącej, półkole mównic na debatę, kamery, reżyserka za szybą i garderoba. Z wyobraźni. Wymiary w metrach. */
import { BoxGeometry, CylinderGeometry, SphereGeometry } from 'three';
import { Dom, type Strefa } from './budynki.ts';
import type { Miejsce } from './ludzie.ts';
import { stoi } from './miejsca.ts';
import { drewno, telebim, transparent, wykladzina, type Telebim } from './tekstury.ts';
import { jasny, mat, pierscien, polysk } from './wnetrza.ts';

const PI = Math.PI;
/** `mownice`: kto staje do debaty, w kolorach partii. Bez debaty stoją puste. */
export function studio(stacja: { nazwa: string; skrot: string; kolor: string }, mownice: readonly { skrot: string; kolor: string }[], naTelebimie: Telebim): Strefa {
  const b = new Dom();
  const [H, Z] = [5.4, 13];
  const [podl, wykl, ciemna, sciana, barwa, blask, szklo, kabel, lustro] = [polysk({ color: 0x454c5c, specular: 0x8899bb, shininess: 80 }), mat({ map: wykladzina('#5a5f68') }), mat({ color: 0x39435a }), mat({ color: 0xe7e5de }), mat({ color: stacja.kolor }), jasny(0xbfe0ff), mat({ color: 0xbfd6dc, transparent: true, opacity: 0.25 }), mat({ color: 0x101114 }), polysk({ color: 0xcfd9dc, specular: 0xffffff, shininess: 90 })];
  b.podloga(podl, -9, 0, 9, Z).podloga(wykl, 9, 0, 16, Z).blok(ciemna, 0, H, Z / 2, 18, 0.08, Z).sufit(9, 0, 16, Z, 3.2);
  b.sciana('x', 0, -9, 9, H, ciemna, [], null).sciana('z', -9, 0, Z, H, ciemna, [], null).sciana('x', Z, -9, 9, H, ciemna, [], null).sciana('z', 9, 0, Z, H, ciemna, [{ gdzie: 10.6, szer: 1.6, wys: 2.5 }], null);
  b.sciana('x', 0, 9, 16, 3.2, sciana, [], null).sciana('z', 16, 0, Z, 3.2, sciana, [], null).sciana('x', Z, 9, 16, 3.2, sciana, [{ gdzie: 12.6, szer: 1.6, wys: 2.45, zamkniete: true }], null).sciana('x', 6.6, 9, 16, 3.2, sciana, [{ gdzie: 11.2, szer: 1.5, wys: 2.4 }], null);
  // Dekoracja: telebim, pasy światła i znak stacji
  b.blok(b.czarny, 0, 1.15, 0.22, 6.2, 3.6, 0.12).naScianie(jasny(0xffffff, telebim(naTelebimie)), 0, 2.95, 0.3, 6, 3.375, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) b.blok(i % 2 ? blask : barwa, s * (3.7 + i * 0.75), 0.3, 0.2 + i * 0.04, 0.34, 4.2 - i * 0.5, 0.08);
    b.tabliczka(stacja.nazwa, stacja.kolor, s * 7.6, 3.3, 0.16, 0, 2.2);
  }
  // Podest ze stołem prowadzącej, po którego bokach siedzą goście
  b.walec(barwa, 0, 0, 3.3, 3.05, 0.1, 3.05, 48).walec(podl, 0, 0.1, 3.3, 2.95, 0.02, 2.95, 48);
  const blat = polysk({ map: drewno('#e8e4da', 31), specular: 0x99aaaa });
  b.dodaj(blat, pierscien(0.75, 1.55, 0.84, 0.9, 0.15, PI - 0.15, 32).translate(0, 0, 2.5)).dodaj(barwa, pierscien(1.36, 1.44, 0.12, 0.84, 0.2, PI - 0.2, 32).translate(0, 0, 2.5)).zderz(0, 3.5, 2.6, 1);
  const prowadzaca = b.siedzenie('czarne', 0, 2.5, 0);
  const goscie = [-1, 1].map((s) => b.siedzenie('czarne', s * 2.05, 3.1, -s * (PI / 2 + 0.35)));
  for (const m of [prowadzaca, ...goscie]) m.y = 0.12;
  for (const x of [-0.5, 0.5]) b.blok(b.papier, x, 0.9, 3.65, 0.22, 0.012, 0.3).walec(b.szyba, x * 1.6, 0.9, 3.5, 0.035, 0.13, 0.03, 8);
  // Tło debaty: podświetlone panele i napis, żeby twarze odcinały się od ściany
  for (let i = 0; i < 9; i++) b.blok(i % 2 ? barwa : jasny(0x86b4ea), -8.8, 0.35, 2.7 + i * 0.95, 0.06, i % 2 ? 3.7 : 4.1, i % 2 ? 0.78 : 0.1);
  b.blok(b.czarny, -8.72, 2.5, 6.6, 0.06, 1.05, 4.6).naScianie(jasny(0xffffff, transparent('DEBATA', 1024, 220, '#132a5c', '#ffffff')), -8.67, 3.02, 6.6, 4.4, 0.94, PI / 2);
  // Mównice na debatę w łuku, każda w barwach partii
  const n = Math.max(3, Math.min(8, mownice.length));
  const debata: Miejsce[] = [];
  for (let i = 0; i < n; i++) {
    const m = mownice[i];
    const z = 3 + ((i + 0.5) * 7.4) / n;
    const kat = PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 0.5;
    b.dodaj(polysk({ color: 0xdfe3ea }), new BoxGeometry(0.34, 1.06, 0.5).translate(-6.9, 0.53, z)).dodaj(b.czarny, new BoxGeometry(0.44, 0.04, 0.6).translate(-6.9, 1.08, z)).zderz(-6.9, z, 0.5, 0.6).blok(mat({ color: m?.kolor ?? '#5b6270' }), -6.72, 0.15, z, 0.03, 0.75, 0.42);
    if (m) b.tabliczka(m.skrot, m.kolor, -6.7, 0.95, z, PI / 2, 0.6);
    b.pret(b.czarny, [-6.9, 1.1, z], [-7.05, 1.34, z], 0.01, 5);
    debata.push(stoi(-7.45, z, kat));
  }
  // Kamery studyjne na cokołach, monitor podglądu i zegar
  const kamera = (x: number, z: number, kat: number): void => { b.walec(b.czarny, x, 0, z, 0.36, 0.14, 0.36, 18).walec(b.zelazo, x, 0.14, z, 0.09, 1.1, 0.07, 12).dodaj(b.czarny, new BoxGeometry(0.34, 0.36, 0.7).rotateY(kat).translate(x, 1.45, z)).dodaj(b.czarny, new CylinderGeometry(0.13, 0.1, 0.3, 14).rotateX(PI / 2).rotateY(kat).translate(x + Math.sin(kat) * 0.48, 1.45, z + Math.cos(kat) * 0.48)).dodaj(jasny(0xe02b2b), new SphereGeometry(0.035, 8, 6).translate(x, 1.68, z)).zderz(x, z, 0.75, 0.75); };
  kamera(0, 7.6, PI); kamera(3.6, 6.8, PI + 0.5); kamera(-3, 7.6, -PI / 2);
  for (const [x0, z0, x1, z1] of [[0, 7.9, 0.6, 12.6], [3.8, 7, 5, 12.6], [-2.6, 7.8, -1.2, 12.6]] as const) b.pret(kabel, [x0, 0.02, z0], [x1, 0.02, z1], 0.018, 5);
  // Kratownica z reflektorami
  for (const z of [2.2, 6.2, 10.2]) { b.pret(b.zelazo, [-8.6, H - 0.5, z], [8.6, H - 0.5, z], 0.04, 6); for (let i = 0; i < 7; i++) { const x = -7.2 + i * 2.4; b.walec(b.czarny, x, H - 0.95, z, 0.16, 0.34, 0.12, 12).walec(blask, x, H - 0.97, z, 0.14, 0.03, 0.14, 12); } }
  b.blok(b.czarny, 8.8, 3.3, 5, 0.08, 0.4, 1.5).naScianie(jasny(0xd8303a), 8.74, 3.5, 5, 1.3, 0.26, -PI / 2).tabliczka('NA ŻYWO', '#d8303a', 8.72, 3.5, 5, -PI / 2, 1.2);
  // Widownia
  const widownia: Miejsce[] = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) widownia.push(b.siedzenie('stol', -5.4 + i * 0.95, 10.7 + r * 1.15, PI));
  // Reżyserka: pulpit pod ścianą monitorów
  b.naScianie(szklo, 9.13, 2.1, 3.4, 4.6, 1.2, PI / 2);
  b.mebel(b.drewno, 12.6, 0, 1.7, 5, 0.76, 0.8).blok(b.czarny, 12.6, 0.76, 1.6, 4.4, 0.06, 0.5); for (let i = 0; i < 22; i++) b.blok([barwa, blask, b.zloto][i % 3]!, 10.7 + i * 0.18, 0.82, 1.5 + (i % 2) * 0.16, 0.07, 0.03, 0.07);
  const obrazy = [jasny(0x2b4f86), jasny(0x7a2d3a), jasny(0x2f6b52), jasny(0xffffff, telebim(naTelebimie))];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.blok(b.czarny, 10.7 + i * 1.28, 1.35 + k * 0.78, 0.16, 1.2, 0.7, 0.08).naScianie(obrazy[(i + k * 3) % 4]!, 10.7 + i * 1.28, 1.7 + k * 0.78, 0.22, 1.1, 0.6, 0);
  const rezyser = [11.4, 13.6].map((x) => b.siedzenie('czarne', x, 2.6, PI));
  // Garderoba: lustro w żarówkach
  b.mebel(b.bialy, 15.6, 0, 9.6, 0.6, 0.78, 2.6).blok(b.zloto, 15.88, 0.95, 9.6, 0.05, 1.3, 2.3).naScianie(lustro, 15.84, 1.6, 9.6, 2.15, 1.15, -PI / 2); for (let i = 0; i < 8; i++) b.dodaj(b.lampa, new SphereGeometry(0.05, 8, 6).translate(15.8, 2.3, 8.5 + i * 0.31));
  for (let i = 0; i < 5; i++) b.walec([barwa, b.zloto, b.szyba][i % 3]!, 15.6, 0.78, 8.7 + i * 0.35, 0.035, 0.1 + (i % 2) * 0.06, 0.03, 8);
  b.siedzenie('czarne', 14.8, 9.6, PI / 2);
  b.kanapa(mat({ color: 0x3d5a80 }, true), 13.4, 7.2, 0, 2).kwiat(9.6, 12.4, 1.6).kwiat(15.5, 12.4, 1.6);
  for (const [x, z] of [[12.5, 3.4], [12.5, 9.8]] as const) b.blok(b.lampa, x, 3.14, z, 2.4, 0.05, 1);
  b.tabliczka('REŻYSERKA', '#3a3a3a', 11.2, 2.75, 6.74, 0, 1.4).tabliczka('STUDIO', stacja.kolor, 9.14, 2.85, 10.6, PI / 2, 1.4);
  b.miejsca['prowadzaca'] = [prowadzaca]; b.miejsca['rozmowca'] = [goscie[1]!]; b.miejsca['debata'] = debata; b.miejsca['widownia'] = widownia; b.miejsca['rezyser'] = rezyser;
  b.miejsca['operatorzy'] = [stoi(0.1, 8.5, PI), stoi(4.1, 7.6, PI + 0.5), stoi(-2.1, 7.7, -PI / 2)]; b.miejsca['wizaz'] = [stoi(14.3, 8.3, 0.9)];
  for (const m of [...b.miejsca['operatorzy'], ...b.miejsca['wizaz']]) b.zderz(m.x, m.z, 0.3, 0.3);
  b.cel('wywiad', 'Stół w studiu', 'Usiądź do rozmowy', -1.7, 3.6, { x: -2.3, z: 5, kat: 2.7 }, 2.1)
    .cel('debata', 'Mównice na debatę', 'Przećwicz i sprawdź, kto przyjdzie', -5.8, 6, { x: -4.8, z: 5.7, kat: -PI / 2 }, 1.7)
    .cel('rezyserka', 'Reżyserka', 'Zobacz, o czym dziś mówią media', 12.5, 3.4, { x: 12.5, z: 4.4, kat: PI }, 1.8)
    .cel('garderoba', 'Garderoba', 'Przygotuj się do kamery', 14.6, 10.6, { x: 13.4, z: 10.4, kat: PI / 2 }, 1.7)
    .cel('wyjazd', 'Wyjście z telewizji', 'Wróć na plac albo jedź dalej', 12.6, Z, { x: 12.6, z: Z - 1.3, kat: PI }, 1.7);
  b.napisy.push({ x: 0, z: 5.6, tekst: 'Studio' }, { x: -5, z: 9.2, tekst: 'Debata' }, { x: 12.6, z: 5, tekst: 'Reżyserka' }, { x: 12, z: 9.4, tekst: 'Garderoba' });
  return b.skoncz({ wejscie: { x: 12.4, z: 11.4, kat: -PI / 2 - 0.25 }, gdzie: (x, z) => x > -9 && x < 16 && z > 0 && z < Z, trasy: [[[5.6, 9.6], [5.6, 4.6]]], zasieg: 17, srodek: 3, sila: 0.85, niebo: 2.2, ziemia: 0x8a90a0 });
}
