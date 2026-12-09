import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

@Component({
  selector: 'app-logros',
  templateUrl: 'logros.page.html',
  styleUrls: ['logros.page.scss'],
  imports: [IonContent, RouterLink],
})
export class LogrosPage {}