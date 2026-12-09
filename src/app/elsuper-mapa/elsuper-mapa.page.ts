import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

// esto lo uso para limitar los tipos de nodo que puede tener el mapa
type TipoNodo = 'enemigo' | 'descanso';

// aqui defino como es un nodo del mapa para saber su posicion y su tipo cuando lo pinte
interface NodoMapa {
  id: string;
  tipo: TipoNodo;
  x: number;
  y: number;
  piso: number;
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
  // aqui guardo los nodos separados por pisos para organizar el mapa de abajo a arriba
  pisos: NodoMapa[][] = [];
  // aqui dejo todos los nodos juntos porque asi me resulta mas facil recorrerlos en el html
  nodos: NodoMapa[] = [];
  // aqui guardo las conexiones para dibujar las rutas entre nodos
  conexiones: ConexionMapa[] = [];

  // esto controla el tamaño del dibujo para que el mapa no ocupe tanto y no haya que hacer tanto scroll
  readonly ancho = 700;
  readonly alto = 620;
  readonly margenX = 100;
  readonly margenY = 70;

  constructor() {
    // genero el mapa nada mas entrar para que ya se vea uno aleatorio
    this.generarMapa();
  }

  generarMapa() {
    // limpio todo antes de crear un mapa nuevo para no mezclar nodos viejos con los nuevos
    this.pisos = [];
    this.nodos = [];
    this.conexiones = [];

    const totalPisos = 7;
    // calculo la separacion vertical entre pisos para repartirlos de forma uniforme
    const espacioY = (this.alto - this.margenY * 2) / (totalPisos - 1);

    for (let piso = 0; piso < totalPisos; piso++) {
      const cantidad = this.cantidadNodosPorPiso(piso, totalPisos);
      const fila: NodoMapa[] = [];
      // calculo el espacio horizontal segun cuantos nodos haya en ese piso
      const espacioX = (this.ancho - this.margenX * 2) / Math.max(cantidad - 1, 1);

      for (let i = 0; i < cantidad; i++) {
        // si solo hay un nodo lo pongo en el centro y si hay varios los reparto
        const x = cantidad === 1 ? this.ancho / 2 : this.margenX + espacioX * i;
        // resto el piso para que el mapa vaya subiendo hacia arriba como en slay the spire
        const y = this.alto - this.margenY - piso * espacioY;
        const nodo: NodoMapa = {
          id: `p${piso}-n${i}`,
          tipo: 'enemigo',
          x,
          y,
          piso,
        };
        fila.push(nodo);
        this.nodos.push(nodo);
      }

      this.pisos.push(fila);
    }

    // aqui conecto los pisos entre si para que el mapa tenga caminos
    for (let p = 0; p < this.pisos.length - 1; p++) {
      const actual = this.pisos[p];
      const siguiente = this.pisos[p + 1];

      // me aseguro de que cada nodo tenga al menos una salida para que no quede suelto
      actual.forEach((nodo, index) => {
        const objetivo = siguiente[Math.min(index, siguiente.length - 1)];
        this.agregarConexion(nodo.id, objetivo.id);

        // a veces añado otra conexion para que el mapa tenga mas rutas y no sea tan lineal
        if (siguiente.length > 1 && Math.random() > 0.55) {
          const otro = siguiente[Math.floor(Math.random() * siguiente.length)];
          this.agregarConexion(nodo.id, otro.id);
        }
      });

      // aqui reviso que todos los nodos de arriba tengan entrada para que siempre se pueda llegar
      siguiente.forEach((nodo, index) => {
        const tieneEntrada = this.conexiones.some((c) => c.to === nodo.id);
        if (!tieneEntrada) {
          const origen = actual[Math.min(index, actual.length - 1)];
          this.agregarConexion(origen.id, nodo.id);
        }
      });
    }

    // asigno los tipos al final porque necesito saber antes que nodos estan conectados
    this.asignarTipos();
  }

  cantidadNodosPorPiso(piso: number, totalPisos: number): number {
    // dejo el primer y ultimo piso con un solo nodo para que el inicio y la cima se vean claros
    if (piso === 0 || piso === totalPisos - 1) return 1;
    // en los pisos del medio saco entre 1 y 3 nodos para que el mapa cambie cada vez
    return Math.floor(Math.random() * 3) + 1;
  }

  asignarTipos() {
    for (let p = 0; p < this.pisos.length; p++) {
      for (const nodo of this.pisos[p]) {
        // miro los nodos del piso anterior que conectan con este para saber si viene de un descanso
        const padres = this.conexiones
          .filter((c) => c.to === nodo.id)
          .map((c) => this.getNodo(c.from))
          .filter((n): n is NodoMapa => !!n);

        const padreEsDescanso = padres.some((padre) => padre.tipo === 'descanso');

        // si el nodo anterior es descanso este lo pongo como enemigo porque no quiero dos descansos seguidos
        if (padreEsDescanso) {
          nodo.tipo = 'enemigo';
        } else {
          // si no viene de descanso lo elijo al azar entre enemigo y descanso
          nodo.tipo = Math.random() < 0.5 ? 'enemigo' : 'descanso';
        }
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

  get xCentro() {
    return this.ancho / 2;
  }
}