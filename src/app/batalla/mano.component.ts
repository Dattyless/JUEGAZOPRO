import { Component, input, output } from '@angular/core';
import type { Carta } from '../partida';
import type { Combate } from './combate';
import { CosteComponent } from '../mazo/coste.component';
import { MazoComponent } from '../mazo/mazo.component';

@Component({
  selector: 'app-mano',
  imports: [CosteComponent, MazoComponent],
  templateUrl: './mano.component.html',
  styleUrl: './mano.component.scss',
})
export class ManoComponent {
  readonly combate = input.required<Combate>();
  readonly mazo = input.required<Carta[]>();
  readonly jugar = output<number>();
  readonly terminar = output<void>();

  get robo() {
    // Solo se muestra el contenido, sin revelar la siguiente carta.
    return this.combate().robo.map(i => this.mazo()[i]).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  get descarte() {
    return this.combate().descarte.map(i => this.mazo()[i]).reverse();
  }
}
