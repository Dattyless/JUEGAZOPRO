import { ChangeDetectorRef, Component, ElementRef, inject, ViewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent, NavController } from '@ionic/angular';

import { PartidaService, crearEncuentro } from '../partida';
import type { TipoNodo, NodoMapa, ConexionMapa, Decoracion, EstadoActo, Encuentro } from '../partida';

import { MazoComponent } from '../mazo/mazo.component';

@Component({
  selector: 'app-elsuper-mapa',
  templateUrl: 'elsuper-mapa.page.html',
  styleUrls: ['elsuper-mapa.page.scss'],
  imports: [MazoComponent, IonContent, RouterLink],
})
export class ElsuperMapaPage {
  private readonly nav = inject(NavController);
  private readonly vista = inject(ChangeDetectorRef);
  private readonly router = inject(Router);

  // contenedor con scroll del mapa, para llevar la vista hasta donde esta el jugador
  @ViewChild('zonaMapa') private zonaMapa?: ElementRef<HTMLElement>;

  // adornos del bosque y numeros de piso que pinto de fondo
  decoracion: Decoracion[] = [];
  filasEtiquetas: { numero: number; y: number }[] = [];
  cofresAbiertos: Record<string, string> = {};
  // nodos a los que todavia se puede llegar desde donde esta el jugador (el resto se apagan)
  alcanzables = new Set<string>();
  // nodo que tiene el raton o el foco encima, para enseñar su nombre
  nodoHover: NodoMapa | null = null;

  // lo que enseña la leyenda, con el mismo icono que el mapa
  readonly leyenda: { tipo: TipoNodo; nombre: string }[] = [
    { tipo: 'enemigo', nombre: 'Enemigo' },
    { tipo: 'elite', nombre: 'Élite' },
    { tipo: 'random', nombre: 'Evento' },
    { tipo: 'tienda', nombre: 'Tienda' },
    { tipo: 'descanso', nombre: 'Descanso' },
    { tipo: 'reliquia', nombre: 'Cofre' },
    { tipo: 'boss', nombre: 'Boss' },
  ];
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
  private readonly partidas = inject(PartidaService);
  protected partida = this.partidas.cargar();
  encuentro?: Encuentro;

  // esto controla el tamaño del dibujo (vertical para que no haya scroll horizontal)
  // las columnas y las filas van separadas casi lo mismo para que los nodos no se pisen
  readonly ancho = 560;
  readonly margenX = 80;
  readonly margenY = 100;
  readonly espacioFila = 74;
  readonly columnas = 7;

  // el alto depende de cuantas filas tenga el acto
  get alto(): number {
    return this.margenY * 2 + (this.totalPisos - 1) * this.espacioFila;
  }

  constructor() {
    this.restaurarMapa();
  }

  ionViewWillEnter() {
    // Ionic puede reutilizar la vista al elegir otro personaje.
    const partida = this.partidas.cargar();
    if (this.partida !== partida) {
      this.partida = partida;
      this.restaurarMapa();
      this.vista.detectChanges();
    }
  }

  private restaurarMapa() {
    this.acto = this.partida.acto;
    this.nodoHover = null;
    const estado = this.partida.actos[this.acto];
    if (estado) this.cargarEstadoActo(estado);
    else this.generarMapa();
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

  salir() {
    this.partidas.borrarPartidas();
    void this.nav.navigateRoot('/home', { replaceUrl: true });
  }

  cambiarActo(acto: 1 | 2) {
    if (this.acto === acto) return;
    this.acto = acto;

    const estado = this.partida.actos[acto];
    if (estado) {
      this.cargarEstadoActo(estado);
      this.partidas.guardar(acto, estado);
    } else {
      this.generarMapa();
    }
    this.nodoHover = null;
    this.centrarEnActual(false);
  }

  guardarEstadoActo(acto: 1 | 2) {
    const actual = this.partidas.cargar().actos[acto];
    this.partidas.guardar(acto, {
      pisos: this.pisos,
      conexiones: this.conexiones,
      nodoActualId: this.nodoActualId,
      visitados: Array.from(this.visitados),
      encuentro: this.encuentro,
      decoracion: this.decoracion,
      cofresAbiertos: { ...(actual?.cofresAbiertos ?? {}), ...this.cofresAbiertos },
    });
  }

  cargarEstadoActo(estado: EstadoActo) {
    this.pisos = estado.pisos;
    this.nodos = estado.pisos.flat();
    this.conexiones = estado.conexiones;
    this.nodoActualId = estado.nodoActualId;
    this.visitados = new Set(estado.visitados);
    this.encuentro = estado.encuentro;
    this.decoracion = estado.decoracion ?? [];
    this.cofresAbiertos = estado.cofresAbiertos ?? {};
    this.calcularFilasEtiquetas();
    this.actualizarDisponibles();
  }

  generarMapa() {
    // limpio todo antes de crear un mapa nuevo para no mezclar nodos viejos con los nuevos
    this.encuentro = undefined;
    this.cofresAbiertos = {};
    this.pisos = [];
    this.nodos = [];
    this.conexiones = [];
    this.nodoActualId = null;
    this.visitados = new Set<string>();
    this.disponibles = new Set<string>();

    const filasJugables = this.filasJugables;
    const totalPisos = this.totalPisos;
    const espacioY = this.espacioFila;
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
      // vertical: neow abajo (debajo de la fila 1) y boss arriba (encima de la ultima fila), se sube hacia arriba
      const yBase = this.alto - this.margenY - piso * espacioY;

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

    // 6) dejo calculadas las curvas de los caminos, los numeros de piso y los adornos del fondo
    for (const conexion of this.conexiones) conexion.d = this.calcularCurva(conexion);
    this.calcularFilasEtiquetas();
    this.decoracion = this.generarDecoracion();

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
    // los 2 primeros caminos empiezan obligatoriamente en columnas distintas;
    // los otros 4 empiezan en cualquier columna (pueden coincidir), asi la fila 1 no sale siempre casi llena
    const inicioA = Math.floor(Math.random() * columnas);
    let inicioB = Math.floor(Math.random() * (columnas - 1));
    if (inicioB >= inicioA) inicioB++;
    const starts = [inicioA, inicioB, ...Array.from({ length: 4 }, () => Math.floor(Math.random() * columnas))];

    const caminos = starts.map((c) => [c]);

    for (let fila = 1; fila < filasJugables; fila++) {
      // agrupo los caminos que estan en el mismo nodo: entre ellos el orden da igual
      const grupos = new Map<number, number[]>();
      caminos.forEach((camino, i) => {
        const col = camino[fila - 1];
        grupos.set(col, [...(grupos.get(col) ?? []), i]);
      });

      // recorro los nodos de izquierda a derecha; para no cruzar, ningun camino puede subir
      // mas a la izquierda que el camino mas a la derecha del nodo anterior
      let minimo = 0;
      for (const col of [...grupos.keys()].sort((a, b) => a - b)) {
        const desde = Math.max(0, col - 1, minimo);
        const hasta = Math.min(columnas - 1, col + 1);
        if (desde > hasta) return null;

        // cada camino elige arriba-izquierda, arriba-recto o arriba-derecha (maximo 1 columna)
        // y luego los ordeno, asi desde un nodo compartido se puede ramificar hacia cualquier lado
        const indices = grupos.get(col)!;
        const elegidos = indices.map(() => this.elegirSiguienteColumna(col, desde, hasta)).sort((a, b) => a - b);
        indices.forEach((idx, k) => caminos[idx].push(elegidos[k]));
        minimo = elegidos[elegidos.length - 1];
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

  elegirSiguienteColumna(colActual: number, desde: number, hasta: number): number {
    // ligera preferencia por seguir recto para que se vea natural
    if (colActual >= desde && colActual <= hasta && Math.random() < 0.45) return colActual;
    return desde + Math.floor(Math.random() * (hasta - desde + 1));
  }

  // nodos que todavia no tienen tipo: no cuentan al comprobar las reglas, porque aun no son nada
  private sinAsignar = new Set<string>();

  asignarTipos() {
    const filasJugables = this.filasJugables;
    // exactamente 7 filas antes del jefe contando hacia atras (con 15 filas es la fila 9)
    const filaCofres = filasJugables - 6;
    this.sinAsignar = new Set<string>();

    // reglas fijas por fila jugable
    for (const nodo of this.nodos) {
      if (nodo.tipo === 'inicio' || nodo.tipo === 'boss') continue;
      const fila = nodo.filaJugable ?? 0;

      if (fila === 1) {
        // fila 1: 100% combates normales
        nodo.tipo = 'enemigo';
      } else if (fila === filaCofres) {
        // toda la fila de cofres del tesoro
        nodo.tipo = 'reliquia';
      } else if (fila === filasJugables) {
        // ultima fila antes del jefe: 100% hogueras
        nodo.tipo = 'descanso';
      } else {
        this.sinAsignar.add(nodo.id);
      }
    }

    // relleno el resto fila a fila de abajo arriba (y en orden aleatorio dentro de cada fila):
    // asi cuando elijo el tipo de un nodo sus padres ya son definitivos y cumplo todas las reglas en una pasada
    for (let fila = 2; fila < filasJugables; fila++) {
      const nodosFila = this.nodos
        .filter((n) => n.filaJugable === fila && this.sinAsignar.has(n.id))
        .sort(() => Math.random() - 0.5);

      for (const nodo of nodosFila) {
        nodo.tipo = this.elegirTipo(this.opcionesValidasParaNodo(nodo, fila, filasJugables));
        this.sinAsignar.delete(nodo.id);
      }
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

    const asignado = (n: NodoMapa) => !this.sinAsignar.has(n.id);
    const padres = this.getPadres(nodo.id).filter(asignado);
    const hijos = this.getHijos(nodo.id).filter(asignado);

    // no dos seguidos del mismo tipo especial en un mismo camino
    if (tipo === 'elite' && padres.some((p) => p.tipo === 'elite')) return false;
    if (tipo === 'descanso' && padres.some((p) => p.tipo === 'descanso')) return false;
    if (tipo === 'tienda' && padres.some((p) => p.tipo === 'tienda')) return false;
    if (tipo === 'elite' && hijos.some((h) => h.tipo === 'elite')) return false;
    if (tipo === 'descanso' && hijos.some((h) => h.tipo === 'descanso')) return false;
    if (tipo === 'tienda' && hijos.some((h) => h.tipo === 'tienda')) return false;

    // un nodo con multiples salidas no puede llevar a dos salas del mismo tipo
    // (solo cuento los hermanos que ya tienen tipo)
    for (const padre of padres) {
      const hermanos = this.getHijos(padre.id).filter((h) => h.id !== nodo.id && asignado(h));
      if (hermanos.some((h) => h.tipo === tipo)) return false;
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
    this.encuentro = this.acto === 1 && nodo.tipo === 'enemigo' ? crearEncuentro() : undefined;
    this.guardarEstadoActo(this.acto);
    if (this.encuentro) {
      this.nodoHover = null;
      void this.router.navigateByUrl('/batalla');
      return;
    }
    if (nodo.tipo === 'reliquia') {
      this.nodoHover = null;
      void this.router.navigateByUrl('/cofre');
      return;
    }
    // llevo la vista hacia arriba, a donde esta ahora el jugador
    this.centrarEnActual(true);
  }

  // para elegir nodo con el teclado (Enter o Espacio) igual que con el raton
  teclaNodo(evento: Event, nodo: NodoMapa) {
    evento.preventDefault();
    this.seleccionarNodo(nodo);
  }

  actualizarDisponibles() {
    // calculo los siguientes nodos posibles segun las conexiones del nodo actual
    this.disponibles = new Set<string>();
    if (this.nodoActualId) {
      for (const conexion of this.conexiones) {
        if (conexion.from === this.nodoActualId) {
          this.disponibles.add(conexion.to);
        }
      }
    }
    this.calcularAlcanzables();
  }

  // recorro el mapa hacia arriba desde el nodo actual: lo que no se puede alcanzar ya se pinta apagado
  calcularAlcanzables() {
    const alcanzables = new Set<string>();
    const pendientes = this.nodoActualId ? [this.nodoActualId] : [];
    while (pendientes.length) {
      const id = pendientes.pop()!;
      if (alcanzables.has(id)) continue;
      alcanzables.add(id);
      for (const conexion of this.conexiones) {
        if (conexion.from === id) pendientes.push(conexion.to);
      }
    }
    this.alcanzables = alcanzables;
  }

  esAlcanzable(id: string): boolean {
    return this.alcanzables.has(id) || this.visitados.has(id);
  }

  conexionApagada(conexion: ConexionMapa): boolean {
    // un camino queda apagado si ni se ha recorrido ni se puede recorrer ya
    if (this.conexionRecorrida(conexion)) return false;
    return !(this.alcanzables.has(conexion.from) && this.alcanzables.has(conexion.to));
  }

  calcularFilasEtiquetas() {
    // un numero por cada fila jugable, en el margen izquierdo
    this.filasEtiquetas = Array.from({ length: this.filasJugables }, (_, i) => ({
      numero: i + 1,
      y: this.alto - this.margenY - (i + 1) * this.espacioFila,
    }));
  }

  generarDecoracion(): Decoracion[] {
    // pongo pinos, arbustos, rocas y hierba al azar, pero solo donde no tapen nodos ni caminos
    const adornos: Decoracion[] = [];
    const tipos: Decoracion['tipo'][] = ['pino', 'pino', 'arbusto', 'roca', 'hierba', 'hierba'];
    const muestras = this.conexiones.flatMap((c) => {
      const a = this.getNodo(c.from)!;
      const b = this.getNodo(c.to)!;
      return [0.25, 0.5, 0.75].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
    });
    const libre = (x: number, y: number) =>
      this.nodos.every((n) => (n.x - x) ** 2 + (n.y - y) ** 2 > (n.tipo === 'boss' ? 4900 : 1600)) &&
      muestras.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > 24 ** 2) &&
      adornos.every((a) => (a.x - x) ** 2 + (a.y - y) ** 2 > 30 ** 2);

    for (let intento = 0; intento < 900 && adornos.length < 70; intento++) {
      const x = 46 + Math.random() * (this.ancho - 70);
      const y = 70 + Math.random() * (this.alto - 150);
      if (!libre(x, y)) continue;
      adornos.push({
        tipo: tipos[Math.floor(Math.random() * tipos.length)],
        x,
        y,
        escala: 0.75 + Math.random() * 0.5,
        giro: Math.random() < 0.5,
      });
    }
    // los de arriba primero para que los de abajo queden delante (sensacion de profundidad)
    return adornos.sort((a, b) => a.y - b.y);
  }

  // muevo el scroll del mapa para que el nodo actual quede centrado (al entrar, al avanzar o al cambiar de acto)
  centrarEnActual(suave: boolean) {
    setTimeout(() => {
      const zona = this.zonaMapa?.nativeElement;
      const svg = zona?.querySelector('svg');
      const nodo = this.nodoActual;
      if (!zona || !svg || !nodo) return;
      const escala = svg.clientWidth / this.ancho;
      // apunto un poco por encima del nodo para que se vean bien las opciones siguientes
      const objetivo = (nodo.y - this.espacioFila * 1.2) * escala - zona.clientHeight / 2;
      const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
      zona.scrollTo({ top: Math.max(0, objetivo), behavior: suave && !reducido ? 'smooth' : 'auto' });
    });
  }

  ionViewDidEnter() {
    const estado = this.partidas.cargar().actos[this.acto];
    if (estado) {
      this.cofresAbiertos = { ...(estado.cofresAbiertos ?? {}), ...this.cofresAbiertos };
      this.encuentro = estado.encuentro;
    }
    this.centrarEnActual(false);
  }

  getDescripcion(tipo?: TipoNodo): string {
    switch (tipo) {
      case 'enemigo':
        return 'Combate contra monstruos';
      case 'elite':
        return 'Enemigo muy fuerte, mejor botín';
      case 'descanso':
        return 'Descansa y recupera vida';
      case 'tienda':
        return 'Compra cartas y objetos';
      case 'reliquia':
        return 'Cofre del tesoro';
      case 'random':
        return 'Puede pasar cualquier cosa';
      case 'boss':
        return 'Jefe final del acto';
      default:
        return 'Punto de partida';
    }
  }

  // posicion del cartel del nodo con el raton encima, sin que se salga por los lados
  get carteX(): number {
    return Math.min(this.ancho - 96, Math.max(96, this.nodoHover?.x ?? 0));
  }

  // nombres de las salas que se pueden elegir ahora mismo (para el texto de ayuda)
  get opcionesTexto(): string {
    const nombres = [...new Set([...this.disponibles].map((id) => this.getTipoNombre(this.getNodo(id)?.tipo)))];
    return nombres.join(' · ');
  }

  get pisoActualTexto(): string {
    const fila = this.nodoActual?.filaJugable;
    if (this.nodoActual?.tipo === 'boss') return 'Jefe';
    return fila ? `${fila} / ${this.filasJugables}` : `0 / ${this.filasJugables}`;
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
    return conexion.d ?? this.calcularCurva(conexion);
  }

  calcularCurva(conexion: ConexionMapa): string {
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

  get cofrePendiente(): boolean {
    const nodo = this.nodoActual;
    return !!nodo && nodo.tipo === 'reliquia' && !this.partidas.cofreAbierto(this.acto, nodo.id);
  }

  abrirCofreActual() {
    void this.router.navigateByUrl('/cofre');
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
