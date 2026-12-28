/** Daty jako tekst RRRR-MM-DD. Silnik nie zna „dzisiaj”: datę zawsze podaje stan gry. */
import { z } from 'zod';
import type { Ordynacja } from './reguly.ts';

type ZTerminem = Exclude<Ordynacja, { system: 'referendum' }>;

const DOBA = 86_400_000;
const naTekst = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const dodajDni = (data: string, dni: number): string => naTekst(Date.parse(data) + dni * DOBA);

const MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export const dataSlownie = (d: string): string => `${Number(d.slice(8, 10))} ${MIESIACE[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
/** Zamienia daty techniczne w zdaniu na czytelne: „2030-05-12” na „12 maja 2030”. */
export const zDatami = (tekst: string): string => tekst.replace(/\b\d{4}-\d{2}-\d{2}\b/g, dataSlownie);

/** Dodaje miesiące; gdy dnia brakuje w miesiącu, bierze ostatni (31 stycznia + 1 miesiąc = 28 lutego). */
export function dodajMiesiace(data: string, ile: number): string {
  const [r, m, d] = data.split('-').map(Number) as [number, number, number];
  const ostatni = new Date(Date.UTC(r, m + ile, 0)).getUTCDate();
  return naTekst(Date.UTC(r, m - 1 + ile, Math.min(d, ostatni)));
}

export const DniWolne = z.strictObject({
  /** Święta stałe jako MM-DD, z rokiem, od którego są wolne. */
  stale: z.array(z.strictObject({ dzien: z.string().regex(/^\d{2}-\d{2}$/), odRoku: z.number().int().optional() })),
  /** Święta ruchome: dni po Wielkanocy. */
  poWielkanocy: z.array(z.number().int()),
  podstawa: z.string(),
});
export type DniWolne = z.infer<typeof DniWolne>;

export function wielkanoc(rok: number): string {
  const a = rok % 19, b = Math.floor(rok / 100), c = rok % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return naTekst(Date.UTC(rok, Math.floor(n / 31) - 1, (n % 31) + 1));
}

export const niedziela = (data: string): boolean => new Date(data).getUTCDay() === 0;

export function dzienWolny(data: string, w: DniWolne): boolean {
  const rok = Number(data.slice(0, 4));
  return niedziela(data)
    || w.stale.some((s) => s.dzien === data.slice(5) && rok >= (s.odRoku ?? 0))
    || w.poWielkanocy.some((n) => dodajDni(wielkanoc(rok), n) === data);
}

export interface Okno {
  /** Pierwszy i ostatni dopuszczalny dzień głosowania. */
  od: string;
  do: string;
  /** Ostatni dzień na zarządzenie wyborów, jeśli przepis go podaje. */
  zarzadzenieDo?: string;
  /** Rada może uchwalić, że wyborów nie będzie. */
  radaMozeZrezygnowac?: boolean;
}

export function dniWolneWOknie(okno: Okno, w: DniWolne): string[] {
  const wynik: string[] = [];
  for (let d = okno.od; d <= okno.do; d = dodajDni(d, 1)) if (dzienWolny(d, w)) wynik.push(d);
  return wynik;
}

export function oknoZwykle(o: ZTerminem, koniecKadencji: string): Okno {
  const t = o.termin?.zwykly;
  if (!t) throw new Error(`${o.nazwa}: termin zwykłych wyborów nie wynika z kadencji`);
  return { od: dodajDni(koniecKadencji, t.odDni), do: dodajDni(koniecKadencji, t.doDni), zarzadzenieDo: dodajDni(koniecKadencji, t.zarzadzenieDo) };
}

/** Po skróceniu kadencji, śmierci lub odwołaniu. Null: do końca kadencji zostało za mało czasu. */
export function oknoPrzedterminowe(o: ZTerminem, zdarzenie: string, koniecKadencji: string): Okno | null {
  const t = o.termin?.przedterminowy;
  if (!t) return null;
  const okno: Okno = { od: dodajDni(zdarzenie, 1), do: dodajDni(zdarzenie, t.doDni) };
  if (t.zarzadzenieDo !== undefined) okno.zarzadzenieDo = dodajDni(zdarzenie, t.zarzadzenieDo);
  const rezygnacja = o.termin?.rezygnacjaRadyMiesiecy;
  if (rezygnacja !== undefined && okno.do > dodajMiesiace(koniecKadencji, -rezygnacja)) okno.radaMozeZrezygnowac = true;
  return przytnij(okno, o.termin?.blokadaPrzedterminowychMiesiecy, koniecKadencji);
}

/** Głosowanie w jednym okręgu po wygaśnięciu mandatu. */
export function oknoUzupelniajace(o: ZTerminem, wakat: string, koniecKadencji: string): Okno | null {
  const t = o.termin?.uzupelniajacy;
  if (!t) return null;
  const granica = t.blokadaPrzed === 'koniecKadencji' ? koniecKadencji : dodajDni(koniecKadencji, o.termin!.zwykly!.zarzadzenieDo);
  return przytnij({ od: dodajDni(wakat, 1), do: dodajMiesiace(wakat, t.doMiesiecy) }, t.blokadaMiesiecy, granica);
}

function przytnij(okno: Okno, blokadaMiesiecy: number | undefined, granica: string): Okno | null {
  if (blokadaMiesiecy === undefined) return okno;
  const ostatni = dodajDni(dodajMiesiace(granica, -blokadaMiesiecy), -1);
  return ostatni < okno.od ? null : { ...okno, do: okno.do < ostatni ? okno.do : ostatni };
}
