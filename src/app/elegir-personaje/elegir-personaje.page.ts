import datos from '../../assets/data/Personajes.json';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

@Component({
  selector: 'app-elegir-personaje',
  templateUrl: 'elegir-personaje.page.html',
  styleUrls: ['elegir-personaje.page.scss'],
  imports: [IonContent, RouterLink],
})
export class ElegirPersonajePage {
  readonly personajes = datos.Personajes;

  seleccionado = this.personajes[0].nombre;

  seleccionar(nombre: string) {
    this.seleccionado = nombre;
  }
}