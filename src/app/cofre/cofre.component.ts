import { Component, DestroyRef, OnInit, inject, input, model, signal } from '@angular/core';
import { CATALOGO_RELIQUIAS, PartidaService } from '../partida';
import type { Reliquia } from '../partida';

@Component({
  selector: 'app-cofre',
  templateUrl: './cofre.component.html',
  styleUrl: './cofre.component.scss',
})
export class CofreComponent implements OnInit {
  private readonly partida = inject(PartidaService);
  private readonly destroyRef = inject(DestroyRef);

  readonly titulo = input('Cofre del tesoro');
  readonly descripcion = input('Haz clic para abrirlo');
  readonly acto = input<1 | 2>();
  readonly nodoId = input<string>();

  readonly abierto = model(false);
  readonly girando = signal(false);
  readonly actual = signal<Reliquia | null>(null);
  readonly obtenida = signal<Reliquia | null>(null);

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.limpiarTimer());
  }

  ngOnInit() {
    const acto = this.acto();
    const nodoId = this.nodoId();
    if (acto && nodoId && this.partida.cofreAbierto(acto, nodoId)) {
      const reliquia = this.partida.reliquiaDeCofre(acto, nodoId);
      this.abierto.set(true);
      this.obtenida.set(reliquia);
      this.actual.set(reliquia);
    }
  }

  abrir() {
    if (this.abierto() || this.girando()) return;

    this.abierto.set(true);
    this.girando.set(true);
    this.obtenida.set(null);

    const catalogo = CATALOGO_RELIQUIAS;
    let i = 0;
    this.actual.set(catalogo[0] ?? null);

    // Ruleta estilo caja misteriosa: pasa rápido por reliquias y va frenando.
    let paso = 70;
    const girar = () => {
      i = (i + 1) % catalogo.length;
      this.actual.set(catalogo[i]);

      if (paso >= 420) {
        this.limpiarTimer();
        this.finalizar();
        return;
      }

      paso = Math.floor(paso * 1.18);
      this.limpiarTimer();
      this.timer = setTimeout(girar, paso);
    };

    this.timer = setTimeout(girar, paso);
  }

  private finalizar() {
    const acto = this.acto();
    const nodoId = this.nodoId();
    let reliquia: Reliquia | null = null;

    if (acto && nodoId) {
      reliquia = this.partida.abrirCofre(acto, nodoId);
    } else {
      const bolsa = CATALOGO_RELIQUIAS;
      reliquia = bolsa.length ? { ...bolsa[Math.floor(Math.random() * bolsa.length)] } : null;
    }

    this.actual.set(reliquia);
    this.obtenida.set(reliquia);
    this.girando.set(false);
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

  private limpiarTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
