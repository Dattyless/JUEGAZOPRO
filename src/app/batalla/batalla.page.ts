import { Component, ElementRef, inject, ViewChild } from '@angular/core';
import { IonContent, NavController } from '@ionic/angular';

import medidas from './medidas-figuras.json';
import personajes from '../../assets/data/Personajes.json';
import enemigos from '../../assets/data/Enemigos.json';

import { PartidaService } from '../partida';

import { VidaComponent } from './vida.component';
import { elegirIntencion, iniciar, jugar, terminarTurno, valido, type Combate } from './combate';
import { ManoComponent } from './mano.component';
import { EnergiaComponent } from './energia.component';
import { MazoComponent } from '../mazo/mazo.component';

// Medidas en pixeles: lienzo, esquina y tamano del contenido visible, y area opaca.
// Se calculan fuera del juego para no procesar los PNG al entrar en batalla.
function encuadre(ruta?: string) {
  const datos = medidas[ruta as keyof typeof medidas];
  if (!datos) return {};
  const [ancho, alto, x, y, visibleX, visibleY, area] = datos;
  // Las siluetas estrechas admiten mas altura que las figuras muy anchas.
  const escala = Math.min(1.05, Math.max(.58, (.22 * visibleY ** 2 / area) ** .25));
  return {
    '--escala': escala,
    '--alto': alto / visibleY,
    '--proporcion': visibleY / visibleX,
    '--centro': -100 * (x + visibleX / 2) / ancho + '%',
    '--base': 100 * (alto - y - visibleY) / alto + '%',
  };
}

@Component({
  selector: 'app-batalla',
  imports: [VidaComponent, ManoComponent, EnergiaComponent, MazoComponent, IonContent],
  templateUrl: 'batalla.page.html',
  styleUrls: ['batalla.page.scss'],
})
export class BatallaPage {
  private readonly nav = inject(NavController);
  readonly personaje = personajes.Personajes.find(
    (p) => p.nombre === localStorage.getItem('personajeSeleccionado'),
  );
  private readonly partidas = inject(PartidaService);
  protected readonly partida = this.partidas.cargar();
  private readonly estado = this.partida.actos[this.partida.acto];
  private readonly encuentro = this.estado?.encuentro;
  readonly enemigo = enemigos.Zona1.find(e => e.nombre === this.encuentro?.enemigo);
  readonly fondo = this.encuentro ? 'assets/FondosBatallas/Generales/' + this.encuentro.fondo + '.png' : '';

  readonly marcoJugador = encuadre(this.personaje?.imagen);
  readonly marcoRival = encuadre(this.enemigo?.imagen);

  combate?: Combate;
  get recompensa() { return this.encuentro?.recompensa ?? 0; }

  @ViewChild('victoria')
  set victoria(panel: ElementRef<HTMLDialogElement> | undefined) {
    panel?.nativeElement.showModal();
  }

  constructor() {
    if (!this.personaje || !this.enemigo || !this.encuentro) return;
    const c = this.encuentro.combate;
    if (c && valido(c, this.partida.mazo.length, this.personaje.energiaMaxima)) {
      this.combate = c;
      if (c.vidaRival === 0 && this.encuentro.recompensa == null) this.guardar();
      // Completa los encuentros guardados antes de introducir las intenciones.
      if (!['ataque1', 'ataque2', 'defensa1', 'defensa2'].includes(c.intencion)) {
        c.intencion = elegirIntencion();
        c.bloqueoRival = 0;
        this.guardar();
      }
    } else {
      this.iniciarBatalla();
    }
  }

  iniciarBatalla() {
    if (!this.personaje || !this.enemigo) return;
    this.combate = iniciar(this.partida.mazo, this.personaje.vidaMaxima,
      this.enemigo.health, this.personaje.energiaMaxima);
    this.guardar();
  }

  jugar(id: number) {
    if (!this.combate) return;
    jugar(this.combate, this.partida.mazo, id);
    this.guardar();
  }

  terminarTurno() {
    if (!this.combate || !this.personaje || !this.enemigo) return;
    terminarTurno(this.combate, this.enemigo, this.personaje.energiaMaxima);
    this.guardar();
  }

  private guardar() {
    if (!this.estado || !this.encuentro) return;
    this.encuentro.combate = this.combate;
    // El saldo y el premio del encuentro se guardan juntos, una sola vez.
    if (this.combate?.vidaRival === 0 && this.enemigo && this.encuentro.recompensa == null) {
      this.encuentro.recompensa = this.enemigo.monedas;
      this.partida.monedas += this.encuentro.recompensa;
    }
    this.partidas.guardar(this.partida.acto, this.estado);
  }

  volver() {
    void this.nav.navigateBack(this.personaje ? '/elsuper-mapa' : '/elegir-personaje');
  }
}
