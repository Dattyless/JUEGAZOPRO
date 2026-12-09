import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

@Component({
  selector: 'app-opciones',
  templateUrl: 'opciones.page.html',
  styleUrls: ['opciones.page.scss'],
  imports: [IonContent, RouterLink],
})
export class OpcionesPage {
  musica = true;
  sonido = true;

  toggleMusica() {
    this.musica = !this.musica;
  }

  toggleSonido() {
    this.sonido = !this.sonido;
  }
}