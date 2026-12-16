import type { Combate } from './batalla/combate';
import { Injectable } from '@angular/core';
import personajes from '../assets/data/Personajes.json';
import cartas from '../assets/data/CartasBasicas.json';
import enemigos from '../assets/data/Enemigos.json';
import reliquiasData from '../assets/data/Reliquias.json';

// esto lo uso para limitar los tipos de nodo que puede tener el mapa
export type TipoNodo = 'inicio' | 'enemigo' | 'descanso' | 'elite' | 'tienda' | 'reliquia' | 'random' | 'boss';

// aqui defino como es un nodo del mapa para saber su posicion y su tipo cuando lo pinte
export interface NodoMapa {
  id: string;
  tipo: TipoNodo;
  x: number;
  y: number;
  piso: number;
  columna: number;
  filaJugable?: number; // 1..N para filas jugables, undefined para inicio/boss
}

// esto me sirve para guardar las lineas que conectan un nodo con otro
export interface ConexionMapa {
  from: string;
  to: string;
  d?: string; // la curva ya calculada, para no recalcularla en cada repintado
}

// adornos del bosque que pinto en los huecos del mapa (no se pueden pulsar)
export interface Decoracion {
  tipo: 'pino' | 'arbusto' | 'roca' | 'hierba';
  x: number;
  y: number;
  escala: number;
  giro: boolean;
}

export interface EstadoActo {
  pisos: NodoMapa[][];
  conexiones: ConexionMapa[];
  nodoActualId: string | null;
  visitados: string[];
  encuentro?: Encuentro;
  decoracion: Decoracion[];
  cofresAbiertos?: Record<string, string>; // nodoId -> reliquiaId
}

export interface Encuentro {
  enemigo: string;
  fondo: string;
  combate?: Combate;
  recompensa?: number;
}

export type Carta = typeof cartas.CartasBasicas[number];
export type Reliquia = (typeof reliquiasData.relics)[number];

export const CATALOGO_RELIQUIAS: readonly Reliquia[] = reliquiasData.relics;

function nuevaPartida(monedas = 0): Partida {
  const mazo = ['Ataque', 'Defensa'].flatMap(tipo => {
    const carta = cartas.CartasBasicas.find(c => c.tipo === tipo)!;
    return Array.from({ length: 5 }, () => ({ ...carta }));
  });
  return { acto: 1, actos: {}, mazo, reliquias: [] };
}

export interface Partida {
  return { acto: 1, actos: {}, mazo, monedas };
}

interface Partida {
  monedas: number;
  mazo: Carta[];
  reliquias: Reliquia[];
  acto: 1 | 2;
  actos: Partial<Record<1 | 2, EstadoActo>>;
}

const fondos = [
  'AgujeroNegro',
  'AldeaBoreal',
  'ArbolCristal',
  'ArcadeRetro',
  'ArcoDesierto',
  'Atlantida',
  'AzoteaCerezos',
  'AzoteaNeon',
  'BarcoPirata',
  'BarrioFaroles',
  'BazarNocturno',
  'BibliotecaInundada',
  'BosqueAzul',
  'CalderaLava',
  'CamaraTesoro',
  'CascadaSubterranea',
  'CastilloEspinas',
  'CastilloInfinito',
  'CatedralEclipse',
  'Coliseo',
  'EstacionCometa',
  'FabricaEngranajes',
  'FaroTormenta',
  'FosilDragon',
  'Fundicion',
  'GeodaEsmeralda',
  'GranCirco',
  'GranjaTrigo',
  'JardinDiminuto',
  'Konoha',
  'LaboratorioToxico',
  'LagoSaturno',
  'LunaSangre',
  'MazmorraEsmeralda',
  'MolinosCielo',
  'Namek',
  'NaufragioCoral',
  'OjoDesierto',
  'Olimpo',
  'PalacioHielo',
  'PuenteFaroles',
  'RamenGigante',
  'SalaVidrieras',
  'SantuarioGong',
  'SetasRubi',
  'ShibuyaLluvia',
  'TelefericoAlpino',
  'TemploCascadas',
  'ToriiOcaso',
  'ValleGlobos',
];

function alAzar<T>(lista: readonly T[]): T {
  return lista[Math.floor(Math.random() * lista.length)];
}

export function crearEncuentro(): Encuentro {
  return { enemigo: alAzar(enemigos.Zona1).nombre, fondo: alAzar(fondos) };
}

@Injectable({ providedIn: 'root' })
export class PartidaService {
  private clave = '';
  private partida: Partida = nuevaPartida();

  borrarPartidas() {
    localStorage.clear();
    this.clave = '';
    this.partida = nuevaPartida();
  }

  cargar(): Partida {
    const personaje = localStorage.getItem('personajeSeleccionado') ?? 'invitado';
    const clave = 'juegazopro.partida.v1.' + personaje;
    if (this.clave === clave) return this.partida;

    this.clave = clave;
    const iniciales = personajes.Personajes.find(p => p.nombre === personaje)?.monedasIniciales;
    this.partida = nuevaPartida(iniciales);
    try {
      const texto = localStorage.getItem(clave);
      if (!texto) return this.partida;
      const datos: Partida = JSON.parse(texto);
      if (datos?.acto !== 1 && datos?.acto !== 2) return this.partida;
      if (Number.isSafeInteger(datos.monedas) && datos.monedas >= 0) {
        this.partida.monedas = datos.monedas;
      }
      for (const acto of [1, 2] as const) {
        const estado = datos.actos?.[acto];
        if (!estado || !Array.isArray(estado.pisos) || estado.pisos.length !== (acto === 1 ? 17 : 16)
          || !estado.pisos.every(fila => Array.isArray(fila) && fila.length > 0)
          || !Array.isArray(estado.conexiones) || !Array.isArray(estado.visitados)
          || !Array.isArray(estado.decoracion)) continue;
        const actual = estado.pisos.flat().find(n => n?.id === estado.nodoActualId);
        if (!actual) continue;
        if (acto === 1 && actual.tipo === 'enemigo') {
          if (!estado.encuentro || !fondos.includes(estado.encuentro.fondo)
            || !enemigos.Zona1.some(e => e.nombre === estado.encuentro?.enemigo)) {
            estado.encuentro = crearEncuentro();
          }
        } else {
          delete estado.encuentro;
        }
        this.partida.actos[acto] = estado;
      }
      this.partida.acto = datos.acto;
      if (Array.isArray(datos.reliquias)) {
        this.partida.reliquias = datos.reliquias.filter((r): r is Reliquia => !!r?.id && !!r?.name);
      }
      if (Array.isArray(datos.mazo) && datos.mazo.every(carta => carta?.nombre && carta.imagen && carta.tipo)) {
        this.partida.mazo = datos.mazo;
        // Las partidas antiguas pueden tener nombres anteriores o no tener coste.
        let actualizado = false;
        for (const carta of this.partida.mazo) {
          const antigua = ['Golpe', 'Bloqueo', 'Escudo de zafiro'].includes(carta.nombre);
          const basica = cartas.CartasBasicas.find(c =>
            antigua ? c.tipo === carta.tipo : c.nombre === carta.nombre);
          if (!basica || (!antigua && carta.energia === basica.energia)) continue;
          carta.nombre = basica.nombre;
          carta.imagen = basica.imagen;
          carta.energia = basica.energia;
          actualizado = true;
        }
        if (actualizado) this.persistir();
      } else {
        // Las partidas anteriores al mazo conservan su mapa y encuentro.
        this.persistir();
      }
    } catch {
      // Una partida ilegible no debe impedir entrar al mapa.
    }
    return this.partida;
  }

  guardar(acto: 1 | 2, estado: EstadoActo) {
    const partida = this.cargar();
    partida.acto = acto;
    partida.actos[acto] = estado;
    this.persistir();
  }

  getReliquias(): Reliquia[] {
    return this.cargar().reliquias;
  }

  cofreAbierto(acto: 1 | 2, nodoId: string): boolean {
    const estado = this.cargar().actos[acto];
    return !!estado?.cofresAbiertos?.[nodoId];
  }

  reliquiaDeCofre(acto: 1 | 2, nodoId: string): Reliquia | null {
    const partida = this.cargar();
    const reliquiaId = partida.actos[acto]?.cofresAbiertos?.[nodoId];
    if (!reliquiaId) return null;
    return partida.reliquias.find((r) => r.id === reliquiaId) ?? CATALOGO_RELIQUIAS.find((r) => r.id === reliquiaId) ?? null;
  }

  abrirCofre(acto: 1 | 2, nodoId: string): Reliquia | null {
    const partida = this.cargar();
    const estado = partida.actos[acto];
    if (!estado) return null;

    estado.cofresAbiertos ??= {};
    const existente = estado.cofresAbiertos[nodoId];
    if (existente) {
      return partida.reliquias.find((r) => r.id === existente) ?? CATALOGO_RELIQUIAS.find((r) => r.id === existente) ?? null;
    }

    const poseidas = new Set(partida.reliquias.map((r) => r.id));
    const disponibles = CATALOGO_RELIQUIAS.filter((r) => !poseidas.has(r.id));
    const bolsa = disponibles.length ? disponibles : CATALOGO_RELIQUIAS;
    const reliquia = { ...alAzar(bolsa) };

    partida.reliquias.push(reliquia);
    estado.cofresAbiertos[nodoId] = reliquia.id;
    this.persistir();
    return reliquia;
  }

  private persistir() {
    try {
      localStorage.setItem(this.clave, JSON.stringify(this.partida));
    } catch (error) {
      console.warn('La partida solo se conservará durante esta sesión.', error);
    }
  }
}
