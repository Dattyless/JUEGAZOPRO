import { Component, computed, input } from '@angular/core';

const siluetas: Record<string, string> = {
  oro: 'M60 4 72 21 91 15 90 32 102 46 116 60 100 72 97 91 78 90 60 116 43 91 23 95 21 75 4 60 21 45 24 24 44 24Z',
  sombras: 'M60 3 74 31 90 12 86 41 112 22 103 66 111 59 95 89 78 94 60 114 42 94 25 89 9 59 17 66 8 22 34 41 30 12 46 31Z',
  ajedrez: 'M18 14H37V26H49V14H71V26H83V14H102L99 40 92 45 96 81 104 90 106 103H14L16 90 24 81 28 45 21 40Z',
  cosplay: 'M60 109C48 96 10 76 10 44C10 16 41 7 60 30C79 7 110 16 110 44C110 76 72 96 60 109Z',
  dormitorio: 'M25 35Q12 30 13 9Q24 22 40 19Q60 8 80 19Q96 22 107 9Q108 30 95 35Q110 45 111 67L104 64 109 84 99 81 94 96 85 92 72 105 60 100 48 105 35 92 26 96 21 81 11 84 16 64 9 67Q10 45 25 35Z',
};

@Component({
  selector: 'app-energia',
  templateUrl: './energia.component.html',
  styleUrl: './energia.component.scss',
})
export class EnergiaComponent {
  readonly tema = input.required<string>();
  readonly actual = input.required<number>();
  readonly maxima = input<number>();
  private static secuencia = 0;
  readonly id = EnergiaComponent.secuencia++;
  readonly contorno = computed(() => siluetas[this.tema()] ?? siluetas['oro']);
}
