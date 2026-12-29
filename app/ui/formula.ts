/** Co mówi marszałek przed głosowaniem i po nim. Zdania zależą od tego, nad czym głosuje sala. */
export interface Glosowane { sprawa: string; izba: 0 | 1; druk: number | null; komisja?: string | undefined; za: number; przeciw: number; wstrzymalo: number; przyjete: boolean; kandydaci?: readonly { nazwa: string; glosy: number }[] | undefined }

const IZBY = [['Sejm', 'Pań i Panów Posłów'], ['Senat', 'Pań i Panów Senatorów']] as const;
const ODRZUCENIE = /: odrzucenie stanowiska (\S+)$/;
const WETO = ': ponowne uchwalenie po wecie';
/** „ustawy „X””, a gdy nazwa sama zaczyna się od słowa „ustawa”, bez powtórki. */
const ustawy = (x: string): string => (/^ustaw[ay] /i.test(x) ? `projektu „${x}”` : `ustawy „${x}”`);

/** Za czym jest ten, kto głosuje „za”, i jak brzmi wynik po obu stronach. `kto` to sala: izba albo komisja. */
function sens(g: Glosowane, kto: string): { za: string; tak: string; nie: string } {
  if (g.komisja) {
    if (g.sprawa.startsWith('Poprawka ')) return { za: `przyjęciem: „${g.sprawa}”`, tak: `${kto} poprawkę przyjęła`, nie: `${kto} poprawkę odrzuciła` };
    const i = g.sprawa.indexOf(': ');
    return { za: `poparciem ${ustawy(i < 0 ? g.sprawa : g.sprawa.slice(i + 2))}`, tak: `${kto} projekt poparła`, nie: `${kto} projekt odrzuciła` };
  }
  if (g.druk !== null) {
    const s = ODRZUCENIE.exec(g.sprawa);
    if (s) return { za: `odrzuceniem stanowiska ${s[1]} do ${ustawy(g.sprawa.slice(0, s.index))}`, tak: `${kto} stanowisko ${s[1]} odrzucił`, nie: `${kto} stanowisko ${s[1]} przyjął` };
    if (g.sprawa.endsWith(WETO)) return { za: `ponownym uchwaleniem ${ustawy(g.sprawa.slice(0, -WETO.length))}`, tak: `${kto} ustawę ponownie uchwalił`, nie: `${kto} nie uchwalił ustawy ponownie` };
    return { za: `przyjęciem ${ustawy(g.sprawa)}`, tak: `${kto} ustawę przyjął`, nie: `${kto} ustawę odrzucił` };
  }
  return { za: `przyjęciem wniosku „${g.sprawa}”`, tak: `${kto} wniosek przyjął`, nie: `${kto} wniosek odrzucił` };
}
/** Trzy wezwania, po których sala głosuje kolejno: za, przeciw i wstrzymanie się. Wybór osoby ma jedno wezwanie. */
export function wezwania(g: Glosowane): string[] {
  const wy = IZBY[g.izba][1];
  if (g.kandydaci) return [`Przystępujemy do głosowania: ${g.sprawa}. Proszę ${g.izba ? 'Panie i Panów Senatorów' : 'Panie i Panów Posłów'} o naciśnięcie przycisku przy nazwisku wybranego kandydata.`];
  return [`Kto z ${wy} jest za ${sens(g, '').za}, zechce podnieść rękę i nacisnąć przycisk.`, 'Kto jest przeciw?', 'Kto się wstrzymał?'];
}
export function ogloszenie(g: Glosowane): string {
  const kto = g.komisja ? 'Komisja' : IZBY[g.izba][0];
  if (g.kandydaci) {
    const l = [...g.kandydaci].sort((a, b) => b.glosy - a.glosy);
    return `${l.map((k) => `${k.nazwa}: ${k.glosy}`).join(', ')}. ${g.przyjete ? `${kto} ${g.komisja ? 'dokonała' : 'dokonał'} wyboru: ${l[0]!.nazwa}.` : 'Nikt nie uzyskał wymaganej większości.'}`;
  }
  const s = sens(g, kto);
  return `Za głosowało ${g.za}, przeciwko ${g.przeciw}, wstrzymało się ${g.wstrzymalo}. ${g.przyjete ? s.tak : s.nie}.`;
}
/** Przebieg w czasie: ile trwa wezwanie, ile naciskanie przycisków i dokąd wtedy dochodzi licznik głosów. */
const RUNDY = [[4600, 1300, 0.34], [1300, 1200, 0.68], [1300, 1000, 1]] as const;
const WYBOR = [[4600, 2600, 1]] as const;
export function przebieg(ms: number, wybor: boolean): { czesc: number; runda: number } {
  const rundy: readonly (readonly [number, number, number])[] = wybor ? WYBOR : RUNDY;
  let [t, od] = [ms, 0];
  for (const [i, [mowi, glosuja, doo]] of rundy.entries()) {
    if (t < mowi) return { czesc: od, runda: i };
    if (t < mowi + glosuja) return { czesc: od + ((doo - od) * (t - mowi)) / glosuja, runda: i };
    t -= mowi + glosuja; od = doo;
  }
  return { czesc: 1, runda: rundy.length - 1 };
}
