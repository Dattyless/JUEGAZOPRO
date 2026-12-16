import type { Carta } from '../partida';

type Intencion = 'ataque1' | 'ataque2' | 'defensa1' | 'defensa2';

export function elegirIntencion(): Intencion {
  const tipo = Math.random() < .5 ? 'ataque' : 'defensa';
  const fuerza = Math.random() < .5 ? 1 : 2;
  return `${tipo}${fuerza}`;
}

// Cada copia se identifica por su posicion en el mazo permanente.
export interface Combate {
  robo: number[];
  mano: number[];
  descarte: number[];
  turno: number;
  energia: number;
  bloqueo: number;
  vida: number;
  vidaRival: number;
  bloqueoRival: number;
  intencion: Intencion;
}

function barajar(pila: number[]) {
  for (let i = pila.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pila[i], pila[j]] = [pila[j], pila[i]];
  }
}

function repartir(c: Combate) {
  while (c.mano.length < 5) {
    if (!c.robo.length) {
      if (!c.descarte.length) break;
      c.robo = c.descarte.splice(0);
      barajar(c.robo);
    }
    c.mano.push(c.robo.pop()!);
  }
}

export function iniciar(mazo: Carta[], vida: number, vidaRival: number, energia: number): Combate {
  const c: Combate = {
    mano: [], robo: mazo.map((_, i) => i), descarte: [],
    turno: 1, vida, vidaRival, energia, bloqueo: 0,
    bloqueoRival: 0, intencion: elegirIntencion(),
  };
  barajar(c.robo);
  repartir(c);
  return c;
}

export function valido(c: Combate, total: number, maxima: number) {
  if (![c.robo, c.mano, c.descarte].every(Array.isArray)) return false;
  const ids = [...c.robo, ...c.mano, ...c.descarte];
  return ids.length === total && new Set(ids).size === total && c.mano.length <= 5
    && ids.every(id => Number.isInteger(id) && id >= 0 && id < total)
    && [c.vida, c.vidaRival, c.energia, c.bloqueo, c.turno].every(n => Number.isInteger(n) && n >= 0)
    && c.energia <= maxima && c.turno > 0;
}

export function jugar(c: Combate, mazo: Carta[], id: number) {
  const indice = c.mano.indexOf(id);
  const carta = mazo[id];
  if (!c.vida || !c.vidaRival || indice < 0 || !carta || carta.energia > c.energia) return;
  c.mano.splice(indice, 1);
  c.energia -= carta.energia;
  const absorbido = Math.min(c.bloqueoRival, carta.ataque);
  c.bloqueoRival -= absorbido;
  c.vidaRival = Math.max(0, c.vidaRival - (carta.ataque - absorbido));
  c.bloqueo += carta.defensa;
  c.descarte.push(id);
}

export function terminarTurno(c: Combate, enemigo: Record<Intencion, number>, maxima: number) {
  if (!c.vida || !c.vidaRival) return;
  c.descarte.push(...c.mano.splice(0));
  // El bloqueo dura hasta el siguiente turno de quien se defiende.
  c.bloqueoRival = 0;
  const valor = enemigo[c.intencion];
  if (c.intencion.startsWith('ataque')) {
    c.vida = Math.max(0, c.vida - Math.max(0, valor - c.bloqueo));
  } else {
    c.bloqueoRival = valor;
  }
  c.bloqueo = 0;
  if (!c.vida) return;
  c.turno++;
  c.intencion = elegirIntencion();
  c.energia = maxima;
  repartir(c);
}
