import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

// esto lo uso para limitar los tipos de nodo que puede tener el mapa
type TipoNodo = 'inicio' | 'enemigo' | 'descanso' | 'elite' | 'tienda' | 'reliquia' | 'random' | 'boss';

// aqui defino como es un nodo del mapa para saber su posicion y su tipo cuando lo pinte
interface NodoMapa {
  id: string;
  tipo: TipoNodo;
  x: number;
  y: number;
  piso: number;
  columna: number;
  filaJugable?: number; // 1..N para filas jugables, undefined para inicio/boss
}

// esto me sirve para guardar las lineas que conectan un nodo con otro
interface ConexionMapa {
  from: string;
  to: string;
}

interface EstadoActo {
  pisos: NodoMapa[][];
  nodos: NodoMapa[];
  conexiones: ConexionMapa[];
  nodoActualId: string | null;
  visitados: string[];
  disponibles: string[];
}

@Component({
  selector: 'app-elsuper-mapa',
  templateUrl: 'elsuper-mapa.page.html',
  styleUrls: ['elsuper-mapa.page.scss'],
  imports: [IonContent, RouterLink],
})
export class ElsuperMapaPage {
  // aqui guardo los nodos separados por pisos para organizar el mapa de abajo a arriba
  pisos: NodoMapa[][] = [];
  // aqui dejo todos los nodos juntos porque asi me resulta mas facil recorrerlos en el html
  nodos: NodoMapa[] = [];
  // aqui guardo las conexiones para dibujar las rutas entre nodos
  conexiones: ConexionMapa[] = [];

  // esto guarda en que nodo esta el jugador y que camino ha ido siguiendo
  nodoActualId: string | null = null;
  visitados = new Set<string>();
  disponibles = new Set<string>();

  acto: 1 | 2 = 1;
  private estadosPorActo: Partial<Record<1 | 2, EstadoActo>> = {};

  // esto controla el tamaño del dibujo (vertical para que no haya scroll horizontal)
  readonly ancho = 430;
  readonly alto = 700;
  readonly margenX = 45;
  readonly margenY = 55;
  readonly columnas = 7;

  constructor() {
    // genero el mapa nada mas entrar para que ya se vea uno aleatorio
    this.generarMapa();
  }

  get filasJugables(): number {
    // adaptado a nuestro juego: solo 2 actos
    return this.acto === 1 ? 15 : 14;
  }

  get totalPisos(): number {
    // inicio + filas jugables + boss
    return this.filasJugables + 2;
  }

  get nombreActo(): string {
    return this.acto === 1 ? 'Acto 1' : 'Acto 2';
  }

  cambiarActo(acto: 1 | 2) {
    if (this.acto === acto) return;
    // guardo el estado del acto actual para no perderlo al cambiar
    this.guardarEstadoActo(this.acto);
    this.acto = acto;

    const estado = this.estadosPorActo[acto];
    if (estado) {
      this.cargarEstadoActo(estado);
    } else {
      this.generarMapa();
    }
  }

  guardarEstadoActo(acto: 1 | 2) {
    this.estadosPorActo[acto] = {
      pisos: this.pisos,
      nodos: this.nodos,
      conexiones: this.conexiones,
      nodoActualId: this.nodoActualId,
      visitados: Array.from(this.visitados),
      disponibles: Array.from(this.disponibles),
    };
  }

  cargarEstadoActo(estado: EstadoActo) {
    this.pisos = estado.pisos;
    this.nodos = estado.nodos;
    this.conexiones = estado.conexiones;
    this.nodoActualId = estado.nodoActualId;
    this.visitados = new Set(estado.visitados);
    this.disponibles = new Set(estado.disponibles);
  }

  generarMapa() {
    // limpio todo antes de crear un mapa nuevo para no mezclar nodos viejos con los nuevos
    this.pisos = [];
    this.nodos = [];
    this.conexiones = [];
    this.nodoActualId = null;
    this.visitados = new Set<string>();
    this.disponibles = new Set<string>();

    const filasJugables = this.filasJugables;
    const totalPisos = this.totalPisos;
    const espacioY = (this.alto - this.margenY * 2) / (totalPisos - 1);
    const laneXs = this.getLaneXs(this.columnas);

    // 1) genero 6 caminos por la cuadricula (columnas 0-6)
    const caminos = this.generarCaminos(filasJugables, this.columnas);

    // 2) marco que nodos (filaJugable, columna) estan usados
    const usados = new Set<string>();
    caminos.forEach((camino) => {
      camino.forEach((columna, indexFila) => {
        const filaJugable = indexFila + 1;
        usados.add(this.keyFilaCol(filaJugable, columna));
      });
    });

    // 3) creo nodos: inicio, filas jugables usadas, boss
    for (let piso = 0; piso < totalPisos; piso++) {
      const fila: NodoMapa[] = [];
      // vertical: neow arriba y boss abajo
      const yBase = this.margenY + piso * espacioY;

      if (piso === 0) {
        fila.push(this.crearNodo('p0-n0', 'inicio', this.ancho / 2, yBase, piso, Math.floor(this.columnas / 2), undefined));
      } else if (piso === totalPisos - 1) {
        fila.push(this.crearNodo(`p${piso}-n0`, 'boss', this.ancho / 2, yBase, piso, Math.floor(this.columnas / 2), undefined));
      } else {
        const filaJugable = piso; // piso 1 => fila jugable 1
        for (let columna = 0; columna < this.columnas; columna++) {
          if (!usados.has(this.keyFilaCol(filaJugable, columna))) continue;
          const jitterX = (Math.random() - 0.5) * 10;
          const jitterY = (Math.random() - 0.5) * 10;
          fila.push(
            this.crearNodo(
              `p${piso}-c${columna}`,
              'enemigo',
              laneXs[columna] + jitterX,
              yBase + jitterY,
              piso,
              columna,
              filaJugable
            )
          );
        }
        fila.sort((a, b) => a.columna - b.columna);
      }

      this.pisos.push(fila);
      this.nodos.push(...fila);
    }

    // 4) conexiones desde los caminos (solo entre nodos que existen)
    caminos.forEach((camino) => {
      // inicio -> primera fila jugable
      const primeraCol = camino[0];
      const inicio = this.pisos[0][0];
      const primero = this.getNodoPorPisoColumna(1, primeraCol);
      if (inicio && primero) this.agregarConexion(inicio.id, primero.id);

      for (let i = 0; i < camino.length - 1; i++) {
        const filaA = i + 1;
        const filaB = i + 2;
        const a = this.getNodoPorPisoColumna(filaA, camino[i]);
        const b = this.getNodoPorPisoColumna(filaB, camino[i + 1]);
        if (a && b) this.agregarConexion(a.id, b.id);
      }

      // ultima fila jugable -> boss
      const ultimaCol = camino[camino.length - 1];
      const ultimo = this.getNodoPorPisoColumna(filasJugables, ultimaCol);
      const boss = this.pisos[totalPisos - 1][0];
      if (ultimo && boss) this.agregarConexion(ultimo.id, boss.id);
    });

    // 5) asigno tipos siguiendo las normas
    this.asignarTipos();

    // dejo marcado el inicio y calculo las primeras opciones para que el jugador pueda elegir camino
    const inicio = this.pisos[0]?.[0];
    if (inicio) {
      this.nodoActualId = inicio.id;
      this.visitados.add(inicio.id);
      this.actualizarDisponibles();
    }

    // guardo el estado del acto generado
    this.guardarEstadoActo(this.acto);
  }

  getLaneXs(cantidad: number): number[] {
    // calculo las posiciones horizontales de las 7 columnas/carriles
    const espacio = (this.ancho - this.margenX * 2) / Math.max(cantidad - 1, 1);
    return Array.from({ length: cantidad }, (_, i) => this.margenX + i * espacio);
  }

  // compatibilidad por si queda alguna referencia antigua
  getLaneYs(cantidad: number): number[] {
    const espacio = (this.alto - this.margenY * 2) / Math.max(cantidad - 1, 1);
    return Array.from({ length: cantidad }, (_, i) => this.margenY + i * espacio);
  }

  generarCaminos(filasJugables: number, columnas: number): number[][] {
    // intento varias veces para cumplir reglas (6 caminos, sin cruces, dos inicios distintos)
    for (let intento = 0; intento < 60; intento++) {
      const caminos = this.intentarGenerarCaminos(filasJugables, columnas);
      if (caminos) return caminos;
    }

    // fallback seguro: caminos simples sin cruces
    const fallback: number[][] = [];
    const starts = [0, 1, 2, 3, 4, 5];
    for (let i = 0; i < 6; i++) {
      const camino: number[] = [];
      let col = starts[i % starts.length];
      for (let r = 0; r < filasJugables; r++) {
        camino.push(col);
        const opciones = [col - 1, col, col + 1].filter((c) => c >= 0 && c < columnas);
        col = opciones[Math.min(opciones.length - 1, 1)] ?? col;
      }
      fallback.push(camino);
    }
    return fallback;
  }

  intentarGenerarCaminos(filasJugables: number, columnas: number): number[][] | null {
    // los 2 primeros caminos deben empezar en columnas distintas
    const columnasBarajadas = Array.from({ length: columnas }, (_, i) => i).sort(() => Math.random() - 0.5);
    const inicioA = columnasBarajadas[0];
    const inicioB = columnasBarajadas[1];
    // 6 caminos: los 2 primeros con inicio distinto garantizado, el resto repartidos
    const starts = [
      inicioA,
      inicioB,
      columnasBarajadas[2] ?? inicioA,
      columnasBarajadas[3] ?? inicioB,
      columnasBarajadas[4] ?? inicioA,
      columnasBarajadas[5] ?? inicioB,
    ];

    const caminos = starts.map((c) => [c]);

    for (let fila = 1; fila < filasJugables; fila++) {
      // ordeno por columna actual para aplicar la regla de no cruce
      const orden = caminos
        .map((camino, i) => ({ i, col: camino[fila - 1] }))
        .sort((a, b) => a.col - b.col || a.i - b.i);

      const siguientes = new Array<number>(caminos.length).fill(0);

      for (let k = 0; k < orden.length; k++) {
        const idx = orden[k].i;
        const colActual = orden[k].col;
        const prevNext = k > 0 ? siguientes[orden[k - 1].i] : 0;
        const nextColLimit = k < orden.length - 1 ? orden[k + 1].col + 1 : columnas - 1;
        // no cruce: siguiente no puede ser menor que el siguiente del camino de la izquierda
        const min = Math.max(0, colActual - 1, prevNext);
        const max = Math.min(columnas - 1, colActual + 1, nextColLimit);
        const opciones: number[] = [];
        for (let c = min; c <= max; c++) opciones.push(c);
        if (opciones.length === 0) return null;

        // ligera preferencia por seguir recto para que se vea natural
        const recto = opciones.find((c) => c === colActual);
        let elegido = opciones[Math.floor(Math.random() * opciones.length)];
        if (recto !== undefined && Math.random() < 0.45) elegido = recto;
        siguientes[idx] = elegido;
      }

      for (let i = 0; i < caminos.length; i++) {
        caminos[i].push(siguientes[i]);
      }
    }

    // compruebo que los dos primeros inicios sean distintos (por seguridad)
    if (caminos[0][0] === caminos[1][0]) return null;

    // validacion extra de no cruce
    for (let r = 0; r < filasJugables - 1; r++) {
      const pares = caminos.map((c) => ({ a: c[r], b: c[r + 1] })).sort((x, y) => x.a - y.a || x.b - y.b);
      for (let i = 1; i < pares.length; i++) {
        if (pares[i - 1].b > pares[i].b) return null;
      }
    }

    return caminos;
  }

  asignarTipos() {
    const filasJugables = this.filasJugables;

    // reglas fijas por fila jugable
    for (const nodo of this.nodos) {
      if (nodo.tipo === 'inicio' || nodo.tipo === 'boss') continue;
      const fila = nodo.filaJugable ?? 0;

      // fila 1: 100% combates normales
      if (fila === 1) {
        nodo.tipo = 'enemigo';
        continue;
      }

      // exactamente 7 filas antes del final del acto: cofres del tesoro
      if (fila === filasJugables - 6) {
        nodo.tipo = 'reliquia';
        continue;
      }

      // ultima fila antes del jefe: 100% hogueras
      if (fila === filasJugables) {
        nodo.tipo = 'descanso';
        continue;
      }

      nodo.tipo = 'enemigo';
    }

    // relleno el resto respetando restricciones
    const candidatos = this.nodos
      .filter((n) => {
        const fila = n.filaJugable ?? 0;
        return fila >= 2 && fila <= filasJugables - 1 && fila !== filasJugables - 6;
      })
      .sort(() => Math.random() - 0.5);

    for (const nodo of candidatos) {
      const fila = nodo.filaJugable ?? 0;
      const opciones = this.opcionesValidasParaNodo(nodo, fila, filasJugables);
      nodo.tipo = this.elegirTipo(opciones);
    }

    // segunda pasada para arreglar conflictos de "mismo tipo en salidas multiples"
    for (let i = 0; i < 6; i++) {
      let cambios = 0;
      for (const nodo of this.nodos) {
        if (nodo.tipo === 'inicio' || nodo.tipo === 'boss') continue;
        const fila = nodo.filaJugable ?? 0;
        if (fila === 1 || fila === filasJugables || fila === filasJugables - 6) continue;
        if (!this.tipoEsValido(nodo, nodo.tipo, filasJugables)) {
          const opciones = this.opcionesValidasParaNodo(nodo, fila, filasJugables);
          nodo.tipo = this.elegirTipo(opciones);
          cambios++;
        }
      }
      if (cambios === 0) break;
    }
  }

  opcionesValidasParaNodo(nodo: NodoMapa, fila: number, filasJugables: number): TipoNodo[] {
    const tipos: TipoNodo[] = ['enemigo', 'random', 'tienda', 'elite', 'descanso'];
    return tipos.filter((tipo) => this.tipoEsValido(nodo, tipo, filasJugables, fila));
  }

  tipoEsValido(nodo: NodoMapa, tipo: TipoNodo, filasJugables: number, filaInput?: number): boolean {
    const fila = filaInput ?? nodo.filaJugable ?? 0;

    // filas 1-5: prohibido elites u hogueras
    if (fila >= 1 && fila <= 5 && (tipo === 'elite' || tipo === 'descanso')) return false;

    // reglas fijas
    if (fila === 1 && tipo !== 'enemigo') return false;
    if (fila === filasJugables && tipo !== 'descanso') return false;
    if (fila === filasJugables - 6 && tipo !== 'reliquia') return false;

    const padres = this.getPadres(nodo.id);
    const hijos = this.getHijos(nodo.id);

    // no dos seguidos del mismo tipo especial en un mismo camino
    if (tipo === 'elite' && padres.some((p) => p.tipo === 'elite')) return false;
    if (tipo === 'descanso' && padres.some((p) => p.tipo === 'descanso')) return false;
    if (tipo === 'tienda' && padres.some((p) => p.tipo === 'tienda')) return false;
    if (tipo === 'elite' && hijos.some((h) => h.tipo === 'elite')) return false;
    if (tipo === 'descanso' && hijos.some((h) => h.tipo === 'descanso')) return false;
    if (tipo === 'tienda' && hijos.some((h) => h.tipo === 'tienda')) return false;

    // un nodo con multiples salidas no puede llevar a dos salas del mismo tipo
    for (const padre of padres) {
      const hermanos = this.getHijos(padre.id).filter((h) => h.id !== nodo.id);
      if (this.getHijos(padre.id).length > 1 && hermanos.some((h) => h.tipo === tipo)) return false;
    }

    return true;
  }

  elegirTipo(opciones: TipoNodo[]): TipoNodo {
    if (opciones.length === 0) return 'enemigo';

    // pesos para que se sienta parecido a un mapa de juego
    const pesos: Record<TipoNodo, number> = {
      inicio: 0,
      enemigo: 45,
      random: 22,
      tienda: 10,
      elite: 10,
      descanso: 13,
      reliquia: 0,
      boss: 0,
    };

    const bolsa: TipoNodo[] = [];
    for (const tipo of opciones) {
      const peso = Math.max(1, pesos[tipo] ?? 1);
      for (let i = 0; i < peso; i++) bolsa.push(tipo);
    }
    return bolsa[Math.floor(Math.random() * bolsa.length)] ?? opciones[0];
  }

  getPadres(id: string): NodoMapa[] {
    return this.conexiones
      .filter((c) => c.to === id)
      .map((c) => this.getNodo(c.from))
      .filter((n): n is NodoMapa => !!n);
  }

  getHijos(id: string): NodoMapa[] {
    return this.conexiones
      .filter((c) => c.from === id)
      .map((c) => this.getNodo(c.to))
      .filter((n): n is NodoMapa => !!n);
  }

  crearNodo(id: string, tipo: TipoNodo, x: number, y: number, piso: number, columna: number, filaJugable?: number): NodoMapa {
    return { id, tipo, x, y, piso, columna, filaJugable };
  }

  keyFilaCol(fila: number, columna: number): string {
    return `${fila}-${columna}`;
  }

  getNodoPorPisoColumna(piso: number, columna: number): NodoMapa | undefined {
    return this.nodos.find((n) => n.piso === piso && n.columna === columna);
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
    if (nodo.tipo === 'inicio') return;

    this.nodoActualId = nodo.id;
    this.visitados.add(nodo.id);
    this.actualizarDisponibles();
    this.guardarEstadoActo(this.acto);
  }

  actualizarDisponibles() {
    // calculo los siguientes nodos posibles segun las conexiones del nodo actual
    this.disponibles = new Set<string>();
    if (!this.nodoActualId) return;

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

  getConexionPath(conexion: ConexionMapa): string {
    const desde = this.getNodo(conexion.from);
    const hasta = this.getNodo(conexion.to);
    if (!desde || !hasta) return '';

    // uso una curva suave vertical para que el mapa se vea mas natural
    const dy = (hasta.y - desde.y) * 0.45;
    const c1y = desde.y + dy;
    const c2y = hasta.y - dy;
    return `M ${desde.x} ${desde.y} C ${desde.x} ${c1y}, ${hasta.x} ${c2y}, ${hasta.x} ${hasta.y}`;
  }

  get nodoActual(): NodoMapa | undefined {
    return this.nodoActualId ? this.getNodo(this.nodoActualId) : undefined;
  }

  get pisoActual(): number {
    return this.nodoActual?.piso ?? 0;
  }

  get progreso(): number {
    return Math.round((this.pisoActual / (this.totalPisos - 1)) * 100);
  }

  get tipoActualNombre(): string {
    return this.getTipoNombre(this.nodoActual?.tipo);
  }

  getTipoNombre(tipo?: TipoNodo): string {
    switch (tipo) {
      case 'inicio':
        return 'Inicio';
      case 'enemigo':
        return 'Enemigo';
      case 'elite':
        return 'Élite';
      case 'descanso':
        return 'Descanso';
      case 'tienda':
        return 'Tienda';
      case 'reliquia':
        return 'Cofre';
      case 'random':
        return 'Evento';
      case 'boss':
        return 'Boss';
      default:
        return 'Inicio';
    }
  }

  get xCentro() {
    return this.ancho / 2;
  }
}
