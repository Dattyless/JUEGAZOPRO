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
  personajes = [
    { nombre: 'Guerrero', descripcion: 'Fuerte y resistente en el combate.', foto: 'https://placehold.co/400x560/2f6a3a/eaf6e3?text=Guerrero' },
    { nombre: 'Arquera', descripcion: 'Rápida y precisa a distancia.', foto: 'https://placehold.co/400x560/3f7a45/eaf6e3?text=Arquera' },
    { nombre: 'Mago', descripcion: 'Domina poderes mágicos especiales.', foto: 'https://placehold.co/400x560/2d5e3d/eaf6e3?text=Mago' },
    { nombre: 'Asesino', descripcion: 'Ágil y letal en ataques sorpresa.', foto: 'https://placehold.co/400x560/3a6b3a/eaf6e3?text=Asesino' },
    { nombre: 'Sanador', descripcion: 'Apoya y recupera al equipo.', foto: 'https://placehold.co/400x560/4a8450/eaf6e3?text=Sanador' },
  ];

  seleccionado = this.personajes[0].nombre;

  seleccionar(nombre: string) {
    this.seleccionado = nombre;
  }
}