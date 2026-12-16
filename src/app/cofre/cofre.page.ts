import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { IonContent, NavController } from '@ionic/angular';
import { CATALOGO_RELIQUIAS, PartidaService } from '../partida';
import type { Reliquia } from '../partida';

@Component({
  selector: 'app-cofre-page',
  imports: [IonContent],
  templateUrl: './cofre.page.html',
  styleUrls: ['./cofre.page.scss'],
})
export class CofrePage implements OnInit {
  private readonly nav = inject(NavController);
  private readonly partida = inject(PartidaService);
  private readonly destroyRef = inject(DestroyRef);

  readonly acto = this.partida.cargar().acto;
  private readonly estado = this.partida.cargar().actos[this.acto];
  private readonly nodoId = this.estado?.nodoActualId ?? null;
  private readonly nodo = this.estado?.pisos.flat().find((n) => n.id === this.nodoId);

  readonly fase = signal<'listo' | 'girando' | 'revelado'>('listo');
  readonly actual = signal<Reliquia>(CATALOGO_RELIQUIAS[0]);
  readonly obtenida = signal<Reliquia | null>(null);
  readonly destellos = Array.from({ length: 18 }, (_, i) => i);

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.limpiarTimer());
  }

  ngOnInit() {
    if (!this.estado || !this.nodoId || this.nodo?.tipo !== 'reliquia') {
      this.volver();
      return;
    }

    const previa = this.partida.reliquiaDeCofre(this.acto, this.nodoId);
    if (previa) {
      this.actual.set(previa);
      this.obtenida.set(previa);
      this.fase.set('revelado');
    }
  }

  abrir() {
    if (this.fase() !== 'listo' || !this.nodoId) return;
    this.fase.set('girando');

    const catalogo = CATALOGO_RELIQUIAS;
    let i = Math.floor(Math.random() * catalogo.length);
    this.actual.set(catalogo[i]);

    let paso = 55;
    const total = 34 + Math.floor(Math.random() * 10);
    let vueltas = 0;

    const girar = () => {
      i = (i + 1) % catalogo.length;
      this.actual.set(catalogo[i]);
      vueltas++;

      if (vueltas >= total) {
        this.limpiarTimer();
        this.finalizar();
        return;
      }

      // Frenado progresivo tipo caja misteriosa.
      if (vueltas > total - 12) paso = Math.floor(paso * 1.22);
      else if (vueltas > total - 18) paso = Math.floor(paso * 1.1);

      this.limpiarTimer();
      this.timer = setTimeout(girar, paso);
    };

    this.timer = setTimeout(girar, paso);
  }

  private finalizar() {
    if (!this.nodoId) return;
    const reliquia = this.partida.abrirCofre(this.acto, this.nodoId);
    if (reliquia) this.actual.set(reliquia);
    this.obtenida.set(reliquia);
    this.fase.set('revelado');
  }

  nombreRareza(rareza: string): string {
    switch (rareza) {
      case 'common': return 'Común';
      case 'rare': return 'Rara';
      case 'epic': return 'Épica';
      case 'legendary': return 'Legendaria';
      default: return rareza;
    }
  }

  volver() {
    void this.nav.navigateBack('/elsuper-mapa');
  }

  private limpiarTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
