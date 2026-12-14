import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

// esto lo uso para limitar los tipos de nodo que puede tener el mapa
type TipoNodo = 'enemigo' | 'descanso' | 'elite' | 'tienda' | 'reliquia' | 'random' | 'boss';

// aqui defino como es un nodo del mapa para saber su posicion y su tipo cuando lo pinte
interface NodoMapa {
  id: string;
  tipo: TipoNodo;
  x: number;
  y: number;
  piso: number;
  lane: number;
}

// esto me sirve para guardar las lineas que conectan un nodo con otro
interface ConexionMapa {
  from: string;
  to: string;
}

@Component({
  selector: 'app-elsuper-mapa',
  templateUrl: 'elsuper-mapa.page.html',
  styleUrls: ['elsuper-mapa.page.scss'],
  imports: [IonContent, RouterLink],
})
export class ElsuperMapaPage {
  // aqui guardo los nodos separados por pisos para organizar el mapa de izquierda a derecha
  pisos: NodoMapa[][] = [];
  // aqui dejo todos los nodos juntos porque asi me resulta mas facil recorrerlos en el html
  nodos: NodoMapa[] = [];
  // aqui guardo las conexiones para dibujar las rutas entre nodos
  conexiones: ConexionMapa[] = [];

  // esto guarda en que nodo esta el jugador y que camino ha ido siguiendo
  nodoActualId: string | null = null;
  visitados = new Set<string>();
  disponibles = new Set<string>();

  // esto controla el tamaño del dibujo para que el mapa no ocupe tanto y no haya que hacer tanto scroll
  readonly ancho = 1120;
  readonly alto = 520;
  readonly margenX = 60;
  readonly margenY = 60;

  constructor() {
    // genero el mapa nada mas entrar para que ya se vea uno aleatorio
    this.generarMapa();
  }

  generarMapa() {
    // limpio todo antes de crear un mapa nuevo para no mezclar nodos viejos con los nuevos
    this.pisos = [];
    this.nodos = [];
    this.conexiones = [];
    this.nodoActualId = null;
    this.visitados = new Set<string>();
    this.disponibles = new Set<string>();

    const totalPisos = 11;
    const espacioX = (this.ancho - this.margenX * 2) / (totalPisos - 1);
    const lanes = this.getLaneYs(4);

    for (let piso = 0; piso < totalPisos; piso++) {
      const lanesPiso = this.lanesPorPiso(piso, totalPisos, lanes.length);
      const fila: NodoMapa[] = [];
      const jitterX = piso === 0 || piso === totalPisos - 1 ? 0 : (Math.random() - 0.5) * 18;
      const x = this.margenX + piso * espacioX + jitterX;

      lanesPiso.forEach((lane, i) => {
        // reparto los nodos por carriles para que queden dispersos pero ordenados
        const baseY = lanes[lane];
        const jitterY = piso === 0 || piso === totalPisos - 1 ? 0 : (Math.random() - 0.5) * 16;
        const nodo: NodoMapa = {
          id: `p${piso}-n${i}`,
          tipo: 'enemigo',
          x,
          y: baseY + jitterY,
          piso,
          lane,
        };
        fila.push(nodo);
        this.nodos.push(nodo);
      });

      this.pisos.push(fila);
    }

    // aqui conecto los pisos entre si para que el mapa tenga caminos
    for (let p = 0; p < this.pisos.length - 1; p++) {
      const actual = this.pisos[p];
      const siguiente = this.pisos[p + 1];

      // conecto cada nodo con los mas cercanos del siguiente piso para evitar cruces raros
      actual.forEach((nodo) => {
        const objetivos = this.objetivosCercanos(nodo, siguiente);
        objetivos.forEach((destino) => this.agregarConexion(nodo.id, destino.id));
      });

      // aqui reviso que todos los nodos de arriba tengan entrada para que siempre se pueda llegar
      siguiente.forEach((nodo) => {
        const tieneEntrada = this.conexiones.some((c) => c.to === nodo.id);
        if (!tieneEntrada) {
          const origen = this.origenCercano(nodo, actual);
          if (origen) this.agregarConexion(origen.id, nodo.id);
        }
      });

      // evito nodos sueltos por si algun caso raro deja sin salida
      actual.forEach((nodo) => {
        const tieneSalida = this.conexiones.some((c) => c.from === nodo.id);
        if (!tieneSalida) {
          const destino = this.origenCercano(nodo, siguiente);
          if (destino) this.agregarConexion(nodo.id, destino.id);
        }
      });
    }

    // asigno los tipos al final porque necesito saber antes que nodos estan conectados
    this.asignarTipos();

    // dejo marcado el inicio y calculo las primeras opciones para que el jugador pueda elegir camino
    const inicio = this.pisos[0]?.[0];
    if (inicio) {
      this.nodoActualId = inicio.id;
      this.visitados.add(inicio.id);
      this.actualizarDisponibles();
    }
  }

  getLaneYs(cantidad: number): number[] {
    // calculo las posiciones verticales de los carriles para repartir bien los nodos
    const espacio = (this.alto - this.margenY * 2) / Math.max(cantidad - 1, 1);
    return Array.from({ length: cantidad }, (_, i) => this.margenY + i * espacio);
  }

  lanesPorPiso(piso: number, totalPisos: number, totalLanes: number): number[] {
    // el inicio y la cima van centrados para que se entienda el recorrido
    if (piso === 0 || piso === totalPisos - 1) {
      return [Math.floor((totalLanes - 1) / 2)];
    }

    // en el resto de pisos elijo 2-4 carriles para que haya ramas pero sin caos
    const cantidad = Math.floor(Math.random() * 3) + 2; // 2..4
    const opciones = Array.from({ length: totalLanes }, (_, i) => i);
    const mezcladas = opciones.sort(() => Math.random() - 0.5);
    return mezcladas.slice(0, cantidad).sort((a, b) => a - b);
  }

  objetivosCercanos(nodo: NodoMapa, siguiente: NodoMapa[]): NodoMapa[] {
    // busco los nodos del siguiente piso mas cercanos por carril para que las ramas se parezcan a un mapa de juego
    const ordenados = [...siguiente].sort((a, b) => {
      const da = Math.abs(a.lane - nodo.lane);
      const db = Math.abs(b.lane - nodo.lane);
      return da - db || a.lane - b.lane;
    });

    const resultado: NodoMapa[] = [];
    const primero = ordenados[0];
    if (primero) resultado.push(primero);

    // añado una rama extra solo si es cercana, asi se abren caminos sin hacer un lio de lineas
    const segundo = ordenados.find((candidato) => {
      if (!primero) return false;
      if (candidato.id === primero.id) return false;
      return Math.abs(candidato.lane - nodo.lane) <= 1;
    });

    if (segundo && Math.random() > 0.45) {
      resultado.push(segundo);
    }

    return resultado;
  }

  origenCercano(nodo: NodoMapa, anterior: NodoMapa[]): NodoMapa | undefined {
    // cuando falta una conexion, la conecto con el nodo mas cercano del piso anterior
    return [...anterior].sort((a, b) => {
      const da = Math.abs(a.lane - nodo.lane);
      const db = Math.abs(b.lane - nodo.lane);
      return da - db || a.lane - b.lane;
    })[0];
  }

  asignarTipos() {
    const totalPisos = this.pisos.length;
    const candidatosEspeciales: NodoMapa[] = [];

    for (let p = 0; p < totalPisos; p++) {
      for (const nodo of this.pisos[p]) {
        // el primer nodo lo dejo como enemigo para que el inicio sea claro
        if (p === 0) {
          nodo.tipo = 'enemigo';
          continue;
        }

        // antes del boss siempre tiene que haber un descanso
        if (p === totalPisos - 2) {
          nodo.tipo = 'descanso';
          continue;
        }

        // la cima la dejo como boss para que el final se vea claro
        if (p === totalPisos - 1) {
          nodo.tipo = 'boss';
          continue;
        }

        candidatosEspeciales.push(nodo);
      }
    }

    // coloco minimo 3 tiendas repartidas para que no salgan seguidas
    const pisosBarajados = this.pisos
      .map((_, piso) => piso)
      .filter((piso) => piso > 1 && piso < totalPisos - 2)
      .sort(() => Math.random() - 0.5);

    const pisosTienda: number[] = [];
    for (const piso of pisosBarajados) {
      const muyCerca = pisosTienda.some((p) => Math.abs(p - piso) <= 1);
      if (muyCerca) continue;
      pisosTienda.push(piso);
      if (pisosTienda.length === 3) break;
    }

    // si por lo que sea no han salido 3, relleno con pisos validos no consecutivos
    if (pisosTienda.length < 3) {
      for (const piso of pisosBarajados) {
        if (pisosTienda.includes(piso)) continue;
        const muyCerca = pisosTienda.some((p) => Math.abs(p - piso) <= 1);
        if (muyCerca) continue;
        pisosTienda.push(piso);
        if (pisosTienda.length === 3) break;
      }
    }

    const idsTiendas = new Set<string>();
    for (const piso of pisosTienda) {
      const candidatosPiso = this.pisos[piso].filter((n) => !idsTiendas.has(n.id));
      const elegido = candidatosPiso[Math.floor(Math.random() * candidatosPiso.length)];
      if (elegido) {
        elegido.tipo = 'tienda';
        idsTiendas.add(elegido.id);
      }
    }

    for (let p = 1; p < totalPisos - 1; p++) {
      for (const nodo of this.pisos[p]) {
        if (idsTiendas.has(nodo.id)) continue;
        if (p === totalPisos - 2) continue;

        // miro los nodos del piso anterior que conectan con este para saber si viene de un descanso
        const padres = this.conexiones
          .filter((c) => c.to === nodo.id)
          .map((c) => this.getNodo(c.from))
          .filter((n): n is NodoMapa => !!n);

        const padreEsDescanso = padres.some((padre) => padre.tipo === 'descanso');

        // si el nodo anterior es descanso evito otro descanso seguido
        if (padreEsDescanso) {
          // despues de descanso pongo combate, y el elite sigue siendo menos comun
          nodo.tipo = Math.random() < 0.25 ? 'elite' : 'enemigo';
          continue;
        }

        // reparto el resto de tipos: reliquia baja, random media y elite menos que enemigo
        const siguienteEsDescansoObligatorio = p === totalPisos - 3;
        const despuesDelPrimerEnemigo = p === 1;
        const r = Math.random();
        if (r < 0.05) {
          nodo.tipo = 'reliquia';
        } else if (r < 0.2) {
          nodo.tipo = 'random';
        } else if (r < 0.38) {
          nodo.tipo = 'elite';
        } else if (r < 0.72 || siguienteEsDescansoObligatorio || despuesDelPrimerEnemigo) {
          // despues del primer enemigo no puede salir descanso ni tienda, y antes del descanso obligatorio tampoco descanso
          nodo.tipo = 'enemigo';
        } else {
          nodo.tipo = 'descanso';
        }
      }
    }

    // me aseguro de que siempre haya enemigos en el mapa
    const enemigosMedio = this.nodos.filter(
      (n) => n.piso > 0 && n.piso < totalPisos - 2 && n.tipo === 'enemigo'
    );
    if (enemigosMedio.length < 3) {
      const convertibles = this.nodos.filter(
        (n) =>
          n.piso > 0 &&
          n.piso < totalPisos - 2 &&
          !idsTiendas.has(n.id) &&
          n.tipo !== 'enemigo' &&
          n.tipo !== 'elite'
      );
      const mezcladosConvertibles = convertibles.sort(() => Math.random() - 0.5);
      for (const nodo of mezcladosConvertibles) {
        if (this.nodos.filter((x) => x.piso > 0 && x.piso < totalPisos - 2 && x.tipo === 'enemigo').length >= 3) break;
        nodo.tipo = 'enemigo';
      }
    }
  }

  agregarConexion(from: string, to: string) {
    // compruebo que no exista ya para no repetir la misma linea dos veces
    const existe = this.conexiones.some((c) => c.from === from && c.to === to);
    if (!existe) {
      this.conexiones.push({ from, to });
    }
  }

  getNodo(id: string): NodoMapa | undefined {
    // busco el nodo por id para poder sacar sus coordenadas al dibujar las conexiones
    return this.nodos.find((n) => n.id === id);
  }

  seleccionarNodo(nodo: NodoMapa) {
    // solo dejo avanzar si el nodo es una de las opciones disponibles desde la posicion actual
    if (!this.disponibles.has(nodo.id)) return;

    this.nodoActualId = nodo.id;
    this.visitados.add(nodo.id);
    this.actualizarDisponibles();
  }

  actualizarDisponibles() {
    // calculo los siguientes nodos posibles segun las conexiones del nodo actual
    this.disponibles = new Set<string>();
    if (!this.nodoActualId) return;

    const actual = this.getNodo(this.nodoActualId);
    if (!actual) return;

    for (const conexion of this.conexiones) {
      if (conexion.from === this.nodoActualId) {
        this.disponibles.add(conexion.to);
      }
    }
  }

  esDisponible(id: string): boolean {
    return this.disponibles.has(id);
  }

  esActual(id: string): boolean {
    return this.nodoActualId === id;
  }

  esVisitado(id: string): boolean {
    return this.visitados.has(id);
  }

  conexionDisponible(conexion: ConexionMapa): boolean {
    // marco la conexion si sale del nodo actual y lleva a una opcion que se puede elegir
    return conexion.from === this.nodoActualId && this.disponibles.has(conexion.to);
  }

  conexionRecorrida(conexion: ConexionMapa): boolean {
    // marco la conexion si forma parte del camino que ya ha elegido el jugador
    return this.visitados.has(conexion.from) && this.visitados.has(conexion.to) && !this.conexionDisponible(conexion);
  }

  get xCentro() {
    return this.ancho / 2;
  }
}
