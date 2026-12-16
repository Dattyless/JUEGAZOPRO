import { Component, input } from '@angular/core';
import personajes from '../../assets/data/Personajes.json';
import { EnergiaComponent } from '../batalla/energia.component';

@Component({
  selector: 'app-coste',
  imports: [EnergiaComponent],
  template: '<app-energia [tema]="tema" [actual]="valor()" />',
  styles: [`
    :host {
      position: absolute;
      top: -.25em;
      left: -.23em;
      font-size: clamp(32px, 4vw, 48px);
      pointer-events: none;
    }
    app-energia { display: block; font-size: inherit; }
  `],
})
export class CosteComponent {
  readonly valor = input.required<number>();
  private readonly nombre = localStorage.getItem('personajeSeleccionado');
  readonly tema = personajes.Personajes.find(p => p.nombre === this.nombre)?.temaEnergia ?? 'oro';
}
