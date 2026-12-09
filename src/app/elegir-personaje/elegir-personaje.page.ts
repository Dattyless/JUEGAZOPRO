import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

import datos from '../../assets/data/Personajes.json';

@Component({
  selector: 'app-elegir-personaje',
  templateUrl: 'elegir-personaje.page.html',
  styleUrls: ['elegir-personaje.page.scss'],
  imports: [IonContent, RouterLink],
})
export class ElegirPersonajePage {
  readonly personajes = datos.Personajes;
  seleccionado = this.personajes[0];

  readonly temas: Record<string, string> = {
    'Pirate Token de Fortnite': 'oro',
    'Sung Jinwoo': 'sombras',
    'Kiyotaka Ayanokouji': 'ajedrez',
    'Marin Kitagawa': 'cosplay',
    Sullivan: 'dormitorio',
  };
}
