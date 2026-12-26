/** Skutki decyzji i wydarzeń: jedyny język, w którym treść zmienia świat. */
import { z } from 'zod';

const T = z.string().min(1);
const N = z.number();
const Kto = z.enum(['gracz', 'rzad', 'najblizszy_rywal']);
const Wiek = z.array(N);
export const Skutek = z.discriminatedUnion('co', [
  z.strictObject({ co: z.literal('poparcie'), kto: Kto, sila: N, wiek: Wiek.optional(), przyczyna: z.literal('wydarzenie').optional() }),
  z.strictObject({ co: z.literal('mobilizacja'), kto: Kto, sila: N }),
  z.strictObject({ co: z.enum(['lider', 'wiarygodnosc', 'rozped']), kto: Kto, delta: N }),
  /** Jaki procent niezdecydowanych partia przekonuje do siebie. */
  z.strictObject({ co: z.literal('niezdecydowani'), kto: z.literal('gracz'), delta: N }),
  z.strictObject({ co: z.enum(['znajomosc', 'struktury']), kto: z.literal('gracz'), delta: N }),
  z.strictObject({ co: z.literal('kasa'), kto: z.literal('gracz'), zl: N }),
  /** Nieporządek w finansach partii, 0-100: od niego zależy, czy sprawozdanie zostanie przyjęte. */
  z.strictObject({ co: z.literal('uchybienia'), kto: z.literal('gracz'), delta: N }),
  z.strictObject({ co: z.literal('czlonkowie'), kto: z.literal('gracz'), procent: N }),
  z.strictObject({ co: z.enum(['rzad', 'antysystem', 'polaryzacja', 'dni']), delta: N }),
  /** Zadowolenie frakcji w partii: wszystkich albo jednej, jeśli w niej działa. */
  z.strictObject({ co: z.literal('frakcje'), kto: z.literal('gracz'), id: T.optional(), delta: N }),
  z.strictObject({ co: z.enum(['uwaga', 'problem', 'grupa', 'typ']), id: T, delta: N, opoznienie: N.optional() }),
  z.strictObject({ co: z.literal('opinia'), os: T, delta: N, typ: T.optional() }),
  z.strictObject({ co: z.literal('wydarzenie'), id: T, zaTygodni: N, szansa: N }),
]);
export type Skutek = z.infer<typeof Skutek>;
