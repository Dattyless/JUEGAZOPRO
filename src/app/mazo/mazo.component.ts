import { CosteComponent } from './coste.component';
import { Component, input } from '@angular/core';
import type { Carta } from '../partida';

@Component({
  imports: [CosteComponent],
  selector: 'app-mazo',
  templateUrl: './mazo.component.html',
  styleUrl: './mazo.component.scss',
})
export class MazoComponent {
  readonly cartas = input.required<readonly Carta[]>();
  readonly etiqueta = input('Mazo');
  readonly titulo = input('Mi mazo');
  abierto = false;

  abrir(panel: HTMLDialogElement) {
    this.abierto = true;
    panel.showModal();
  }
}
