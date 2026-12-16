import { Component, input } from '@angular/core';

@Component({
  selector: 'app-vida',
  templateUrl: './vida.component.html',
  styleUrl: './vida.component.scss',
})
export class VidaComponent {
  readonly actual = input.required<number>();
  readonly maxima = input.required<number>();
  readonly bloqueo = input.required<number>();
}
