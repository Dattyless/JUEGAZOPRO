import { AfterViewInit, Component, ElementRef, inject, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';

import datos from '../../assets/data/Personajes.json';

@Component({
  selector: 'app-elegir-personaje',
  templateUrl: 'elegir-personaje.page.html',
  styleUrls: ['elegir-personaje.page.scss'],
  imports: [IonContent, RouterLink],
})
export class ElegirPersonajePage implements AfterViewInit, OnDestroy {
  readonly personajes = datos.Personajes;
  seleccionado = this.personajes[0];

  readonly temas: Record<string, string> = {
    'Pirate Token de Fortnite': 'oro',
    'Sung Jinwoo': 'sombras',
    'Kiyotaka Ayanokouji': 'ajedrez',
    'Marin Kitagawa': 'cosplay',
    Sullivan: 'dormitorio',
  };

  @ViewChild('lienzo', { static: true }) private lienzo!: ElementRef<HTMLCanvasElement>;

  @ViewChild('retrato', { static: true }) private retrato!: ElementRef<HTMLElement>;

  private contexto: CanvasRenderingContext2D | null = null;
  private observador?: ResizeObserver;
  private preferencia?: MediaQueryList;
  private cuadro = 0;
  private anterior = 0;
  private tiempo = 0;
  private ancho = 0;
  private alto = 0;
  private activa = true;
  private readonly zona = inject(NgZone);

  ngAfterViewInit() {
    const canvas = this.lienzo.nativeElement;
    this.contexto = canvas.getContext('2d');
    if (!this.contexto) return;
    this.zona.runOutsideAngular(() => {
      this.preferencia = matchMedia('(prefers-reduced-motion: reduce)');
      this.preferencia.addEventListener('change', this.reiniciar);
      document.addEventListener('visibilitychange', this.reiniciar);
      this.observador = new ResizeObserver(this.reiniciar);
      this.observador.observe(canvas);
      this.reiniciar();
    });
  }

  seleccionar(personaje: typeof this.seleccionado) {
    if (personaje === this.seleccionado) return;
    this.retrato.nativeElement.style.removeProperty('--cara-token');
    this.seleccionado = personaje;
    this.tiempo = 0;
    this.reiniciar();
  }

  ionViewWillEnter() {
    this.activa = true;
    this.reiniciar();
  }

  ionViewDidLeave() {
    this.activa = false;
    this.reiniciar();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.cuadro);
    this.observador?.disconnect();
    this.preferencia?.removeEventListener('change', this.reiniciar);
    document.removeEventListener('visibilitychange', this.reiniciar);
  }

  private readonly reiniciar = () => {
    cancelAnimationFrame(this.cuadro);
    this.anterior = 0;
    if (!this.contexto || !this.activa || document.hidden) return;
    const canvas = this.lienzo.nativeElement;
    this.ancho = canvas.clientWidth;
    this.alto = canvas.clientHeight;
    if (!this.ancho || !this.alto) return;
    const pixel = Math.min(devicePixelRatio, 2);
    const w = Math.round(this.ancho * pixel);
    const h = Math.round(this.alto * pixel);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    this.zona.runOutsideAngular(() => this.pintar(performance.now()));
  };

  private readonly pintar = (ahora: number) => {
    const c = this.contexto!;
    if (this.anterior) this.tiempo += Math.min((ahora - this.anterior) / 1000, .08);
    this.anterior = ahora;
    const t = this.preferencia?.matches ? 1.15 : this.tiempo;
    c.resetTransform();
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.scale(c.canvas.width / this.ancho, c.canvas.height / this.alto);
    // Encuadre panorámico; en vertical los efectos rodean el retrato centrado.
    const escala = Math.min(this.ancho / 770, this.alto / 530);
    const centro = this.ancho * (this.ancho / this.alto < 1.35 ? .5 : .69);
    c.translate(centro, this.alto * .53);
    c.scale(escala, escala);
    c.save();
    switch (this.temas[this.seleccionado.nombre]) {
      case 'oro': this.oro(c, t); break;
      case 'ajedrez': this.ajedrez(c, t); break;
      case 'sombras': this.sombras(c, t); break;
      case 'cosplay': this.lazo(c, t); break;
      case 'dormitorio': this.medidor(c, t); break;
    }
    c.restore();
    if (!this.preferencia?.matches) this.cuadro = requestAnimationFrame(this.pintar);
  };

  private readonly relieveMoneda = new Path2D('M0 -7L2 -2 6 0 2 2 0 7 -2 2 -6 0 -2 -2Z');

  private oro(c: CanvasRenderingContext2D, t: number) {
    const ciclo = t % 4.8;
    const u = Math.min(1, Math.max(0, (ciclo - .25) / 1.65));
    const angulo = 360 * u * u * (3 - 2 * u);
    const retrato = this.retrato.nativeElement;
    const cara = this.preferencia?.matches ? 1 : Math.cos(angulo * Math.PI / 180);
    retrato.style.setProperty('--cara-token', String(cara));
    for (let i = 0; i < 10; i++) {
      const fase = ciclo - .65 - i * .085;
      if (fase < 0 || fase > 2.8) continue;
      const lado = i % 2 ? 1 : -1;
      const x = lado * (18 + (113 + (i % 5) * 22) * (1 - Math.exp(-fase * 2.5)));
      const suelo = 88 + (i % 4) * 15;
      const v = 186 + (i % 5) * 20;
      const gravedad = 480;
      const impacto = (v + Math.sqrt(v * v + 2 * gravedad * suelo)) / gravedad;
      const rebote = Math.max(0, fase - impacto);
      const altura = fase < impacto ? suelo + v * fase - .5 * gravedad * fase * fase :
        Math.max(0, (gravedad * impacto - v) * .32 * rebote - .5 * gravedad * rebote * rebote);
      c.save();
      c.globalAlpha = Math.min(1, fase * 8, (2.8 - fase) * 2);
      c.fillStyle = 'rgba(24,14,7,' + .4 / (1 + altura / 30) + ')';
      c.beginPath(); c.ellipse(x, suelo + 4, 17 + altura * .08, 3.2, 0, 0, Math.PI * 2); c.fill();
      c.translate(x, suelo - altura - 12);
      const giro = fase * 8 / (1 + fase * .65) + i;
      c.rotate(.2 * Math.sin(giro) + Math.min(fase / 2.5, 1) * .85);
      c.scale(.18 + .82 * Math.abs(Math.cos(giro)), 1);
      const metal = c.createLinearGradient(-13, -12, 12, 15);
      metal.addColorStop(0, '#fff0b0'); metal.addColorStop(.4, '#e3ac47'); metal.addColorStop(1, '#86501a');
      c.fillStyle = '#935c26'; c.beginPath(); c.arc(2, 1, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = metal; c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#f6d891'; c.lineWidth = 1.1;
      c.beginPath(); c.arc(0, 0, 10.3, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#a06b2c'; c.fill(this.relieveMoneda);
      c.restore();
    }
  }

  private ajedrez(c: CanvasRenderingContext2D, t: number) {
    // Llamas estrechas y traslúcidas que nacen a ambos lados de los pies.
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 12; i++) {
      const lado = i % 2 ? 1 : -1;
      const fase = (t * .38 + i * .381) % 1;
      const x = lado * (37 + 47 * Math.sin(i * 2.8) ** 2);
      const punta = x + lado * (16 + 14 * Math.sin(t * 2.2 + i));
      const y = 159 - fase * 330;
      const energia = c.createLinearGradient(0, y - 59, 0, y + 34);
      energia.addColorStop(0, '#ffefad00');
      energia.addColorStop(.42, '#ffe4a9cb');
      energia.addColorStop(1, '#e1934100');
      c.globalAlpha = .8 * Math.sin(fase * Math.PI);
      c.fillStyle = energia;
      c.beginPath(); c.moveTo(x, y + 34);
      c.bezierCurveTo(x + lado * 27, y + 7, punta - lado * 12, y - 27, punta, y - 59);
      c.bezierCurveTo(punta - lado * 22, y - 19, x + lado * 6, y + 6, x, y + 34); c.fill();
    }
    c.restore();

    // Piezas grabadas en luz: cruzan el encuadre en diagonal a distinta profundidad.
    const piezas = ['♞', '♜', '♟', '♝', '♛'];
    for (const [i, figura] of piezas.entries()) {
      const fase = (t / (5.4 + i * .41) + i * .27) % 1;
      const lado = i % 2 ? -1 : 1;
      const x = lado * (102 + i * 18 + 34 * Math.sin(fase * Math.PI));
      const y = -310 + 620 * (.26 * fase + .74 * fase * fase);
      c.save(); c.translate(x, y); c.rotate(lado * (.42 - fase * .86));
      c.globalAlpha = Math.min(1, fase * 7, (1 - fase) * 7);
      const tamano = 44 + (i % 3) * 12;
      c.font = tamano + 'px "Segoe UI Symbol", serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const cristal = c.createLinearGradient(-18,-28,17,28);
      cristal.addColorStop(0,'#fff2bb'); cristal.addColorStop(.38,'#b39876'); cristal.addColorStop(.47,'#fff8dc'); cristal.addColorStop(.53,'#796a63'); cristal.addColorStop(1,'#302c37');
      c.strokeStyle = '#e9cfa783'; c.lineWidth = 1.3;
      c.fillStyle = cristal; c.strokeText(figura,0,0); c.fillText(figura,0,0);
      c.restore();
    }
  }

  private readonly guardianes = [
    {
      x: -145, escala: .95, desfase: 0,
      cuerpo: new Path2D('M-42 0L-31 -43 -37 -69 -49 -81 -37 -103 -19 -99 -9 -109 -18 -124 -16 -144 -4 -157 12 -151 18 -133 12 -111 24 -100 38 -103 51 -82 40 -72 29 -41 37 0 12 -8 2 -38 -9 -6Z'),
      detalle: new Path2D('M-16 -138L0 -130 15 -138 4 -119ZM-35 -91L-17 -86 -3 -70 15 -88 39 -92M-22 -62L0 -51 22 -64'),
      ojos: new Path2D('M-12 -136l10 4-2 2-8-3Zm24 0-10 4 2 2 8-3Z'),
    },
    {
      x: 139, escala: 1.08, desfase: 1.35,
      cuerpo: new Path2D('M-40 0L-27 -43 -18 -64 -34 -71 -60 -61 -41 -84 -61 -128 -48 -114 -30 -91 -17 -96 -10 -105 -18 -122 -16 -137 -35 -163 -28 -159 -8 -143 3 -154 14 -143 33 -165 24 -147 18 -132 21 -119 10 -102 20 -93 34 -88 57 -127 54 -106 43 -81 63 -58 36 -67 21 -61 31 -42 41 0 21 -7 0 -43 -19 -5Z'),
      detalle: new Path2D('M-16 -92Q0 -79 20 -93M-19 -78Q1 -67 19 -79M-14 -64Q0 -53 13 -65M-15 -121L-6 -109 -5 -122M16 -123L7 -111 7 -122'),
      ojos: new Path2D('M-15 -131l11 6-4 3-7-5Zm30 0-11 6 4 3 7-5Z'),
    },
  ];

  private sombras(c: CanvasRenderingContext2D, t: number) {
    for (const [i, guardian] of this.guardianes.entries()) {
      const fase = (t + .45 - guardian.desfase + 8) % 8;
      const subida = Math.min(1, fase / 1.6);
      const salida = Math.max(0, Math.min(1, (7.5 - fase) / 1.25));
      const avance = subida * subida * (3 - 2 * subida) * salida * salida * (3 - 2 * salida);
      c.save();
      c.translate(guardian.x, 138 - i * 19);
      c.scale(guardian.escala, guardian.escala);
      const portal = c.createRadialGradient(0, 0, 1, 0, 0, 64);
      portal.addColorStop(0, '#120f26'); portal.addColorStop(.58, '#514494');
      portal.addColorStop(.76, '#ac85ff'); portal.addColorStop(1, '#7959f200');
      c.save(); c.scale(1, .17 + .035 * Math.sin(t * 3 + i)); c.fillStyle = portal;
      c.globalAlpha = .25 + .75 * avance; c.fillRect(-65, -65, 130, 130); c.restore();
      c.beginPath(); c.rect(-89, -225, 178, 226); c.clip();
      c.translate(0, 201 * (1 - avance) + 2 * Math.sin(t * 1.8 + i));
      c.globalAlpha = .88 * avance;
      if (i === 0) {
        c.fillStyle = '#9b426f'; c.beginPath(); c.moveTo(-2, -151);
        const viento = 5 * Math.sin(t * 2.4);
        c.bezierCurveTo(-8,-179,-45,-161+viento,-52,-191+viento);
        c.bezierCurveTo(-48,-149+viento,-23,-169,-13,-145); c.fill();
      } else {
        c.fillStyle = '#9385d743'; c.strokeStyle = '#9a99d881';
        for (const lado of [-1, 1]) {
          c.save(); c.scale(lado,1); c.rotate(.05 * Math.sin(4*t));
          c.beginPath(); c.moveTo(12,-85); c.quadraticCurveTo(64,-166,71,-136);
          c.quadraticCurveTo(80,-112,21,-74); c.fill(); c.stroke(); c.restore();
        }
      }
      const armadura = c.createLinearGradient(-40, -110, 40, -83);
      armadura.addColorStop(0,'#17152e'); armadura.addColorStop(.44,'#42376c'); armadura.addColorStop(.6,'#221b40'); armadura.addColorStop(1,'#0e1028');
      c.fillStyle = armadura; c.strokeStyle = '#9e87ed'; c.lineWidth = 1.3;
      c.fill(guardian.cuerpo); c.stroke(guardian.cuerpo);
      c.strokeStyle = '#7764a9'; c.stroke(guardian.detalle);
      c.shadowColor = '#a98bff'; c.shadowBlur = 7; c.fillStyle = '#dce4ff'; c.fill(guardian.ojos);
      c.restore();
    }
  }

  private readonly patron = (() => {
    const curva = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    curva.setAttribute('d', 'M-48 54 C-33 46 -20 17 0 0 C-17 -10 -54 -43 -58 -24 C-65 3 -32 18 0 0 C16 -18 49 -46 53 -28 C64 -3 35 14 0 0 C11 16 21 41 48 46');
    const largo = curva.getTotalLength();
    return Array.from({length: 181}, (_, i) => curva.getPointAtLength(largo * i / 180));
  })();

  private lazo(c: CanvasRenderingContext2D, t: number) {
    c.translate(142, -79);
    c.rotate(-.11);
    const fase = t % 7.6;
    const avance = Math.min(1, fase / 5.3);
    const indice = Math.min(this.patron.length - 2, Math.floor(avance * 180));
    const a = this.patron[indice], b = this.patron[indice + 1];
    const mezcla = avance * 180 - indice;
    const x = a.x + (b.x - a.x) * mezcla, y = a.y + (b.y - a.y) * mezcla;
    c.lineCap = 'round';
    c.beginPath(); this.patron.forEach(p => c.lineTo(p.x,p.y));
    c.setLineDash([1,5]); c.strokeStyle = '#ffdbec67'; c.stroke(); c.setLineDash([]);
    c.globalAlpha = Math.min(1, (7.6 - fase) / .7);
    c.beginPath(); for (let i = 0; i <= indice; i++) c.lineTo(this.patron[i].x,this.patron[i].y);
    c.lineTo(x,y); c.lineWidth = 3.4; c.strokeStyle = '#ae5678'; c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = '#ffd2e6'; c.stroke();

    // El hilo sale del carrete y se tensa al avanzar la aguja.
    const corte = Math.min(1, Math.max(0, (fase - 6.08) / .48));
    const retroceso = corte * (2 - corte);
    const hiloX = x - retroceso * 29, hiloY = y + retroceso * 19;
    c.beginPath(); c.moveTo(-59,78);
    c.bezierCurveTo(-31,92 + 3 * Math.sin(t * 2), hiloX - 30, hiloY + 22, hiloX,hiloY);
    c.lineWidth = 1; c.strokeStyle = '#f6a8c9c4'; c.stroke();
    c.save(); c.translate(-63,77); c.rotate(-.42);
    c.fillStyle = '#cd966a'; c.fillRect(-13,-12,26,4); c.fillRect(-13,9,26,4);
    c.fillStyle = '#d687ab'; c.fillRect(-9,-8,18,17);
    for(let i=0;i<5;i++){
      const h = -8 + (i * 3.4 + avance * 14) % 17;
      c.fillStyle = '#ffe1ec'; c.fillRect(-9,h,18,.8);
    }
    c.restore(); this.tijeras(c, fase, x, y);
    c.translate(x,y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    c.fillStyle = '#ebf1f3'; c.beginPath(); c.moveTo(3,0);
    c.quadraticCurveTo(-26,-3,-26,0); c.quadraticCurveTo(-26,3,3,0); c.fill();
    c.fillStyle = '#825a72'; c.fillRect(-24,-.6,4,1.2);
  }

  private tijeras(c: CanvasRenderingContext2D, fase: number, x: number, y: number) {
    const entrada = Math.min(1, Math.max(0, (fase - 5.3) / .55));
    if (!entrada) return;
    const retirada = Math.min(1, Math.max(0, (fase - 6.24) / .7));
    const cierre = Math.min(1, Math.max(0, (fase - 5.9) / .18));
    c.save();
    c.globalAlpha *= entrada * (1 - retirada);
    c.translate(x + 13 + 19 * (1 - entrada + retirada), y + 13);
    c.rotate(-2.33);
    for (const lado of [-1, 1]) {
      c.save();
      c.rotate(lado * (.34 * (1 - cierre) + .16 * retirada));
      c.fillStyle = lado > 0 ? '#e5ecf2' : '#a9bec9';
      c.beginPath(); c.moveTo(-2, -1.6); c.quadraticCurveTo(10, -3, 21, 0);
      c.lineTo(0, 1.6); c.closePath(); c.fill();
      c.strokeStyle = '#e6ab83'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, lado * 3);
      c.stroke(); c.beginPath(); c.ellipse(-11, lado * 4, 5, 3.2, lado * .2, 0, 2 * Math.PI);
      c.stroke(); c.restore();
    }
    c.fillStyle = '#f9d697'; c.beginPath(); c.arc(0, 0, 2, 0, 2 * Math.PI); c.fill();
    c.restore();
  }

  private puerta(c: CanvasRenderingContext2D, nivel: number) {
    c.save();
    c.translate(-20, -169);
    const apertura = Math.min(1, Math.max(0, (nivel - .14) / .78));
    const angulo = apertura * 1.12;
    const ancho = 48;
    const alto = 84;
    const luz = c.createLinearGradient(0, alto, 0, alto + 32);
    luz.addColorStop(0, 'rgba(116,255,225,' + .52 * apertura + ')');
    luz.addColorStop(1, '#79e9ef00');
    c.fillStyle = luz;
    c.beginPath(); c.moveTo(3, alto); c.lineTo(ancho, alto); c.lineTo(ancho + 21, alto + 33);
    c.lineTo(-14, alto + 33); c.closePath(); c.fill();
    c.fillStyle = '#454b64'; c.fillRect(-3, -3, ancho + 6, alto + 6);
    const interior = c.createLinearGradient(0, 0, ancho, alto);
    interior.addColorStop(0, '#163645'); interior.addColorStop(.7, '#309b9b'); interior.addColorStop(1, '#aaffdf');
    c.fillStyle = interior; c.fillRect(0, 0, ancho, alto);
    // La bisagra izquierda queda fija y la hoja se proyecta hacia el espectador.
    c.transform(Math.cos(angulo), .15 * Math.sin(angulo), 0, 1, 0, 0);
    c.fillStyle = '#ece0cf'; c.fillRect(0, 0, ancho, alto);
    c.strokeStyle = '#c9b9b3'; c.lineWidth = 1; c.strokeRect(4, 4, ancho - 8, alto - 8);
    for (const [x, y, radio, color] of this.floresPuerta) {
      c.fillStyle = color;
      for (let petalo = 0; petalo < 5; petalo++) {
        const a = petalo * Math.PI * 2 / 5;
        c.beginPath(); c.arc(x + radio * Math.cos(a), y + radio * Math.sin(a), radio * .79, 0, 2 * Math.PI); c.fill();
      }
      c.fillStyle = '#ffe5a0'; c.beginPath(); c.arc(x, y, radio * .63, 0, 2 * Math.PI); c.fill();
    }
    c.fillStyle = '#956936'; c.beginPath(); c.arc(41, 46, 2.8, 0, 2 * Math.PI); c.fill();
    c.restore();
  }

  private readonly floresPuerta = [
    [14, 17, 4.5, '#d487ac'], [32, 29, 3.8, '#b39bce'],
    [16, 51, 3, '#90babf'], [30, 66, 4.6, '#d78cb0'],
  ] as const;

  private medidor(c: CanvasRenderingContext2D, t: number) {
    const matriz = c.getTransform();
    const derecha = (c.canvas.width - matriz.e) / matriz.a;
    c.translate(derecha - 64, -48);
    const pulso = (tiempo: number) => {
      const fase = (tiempo + 7) % 7;
      const onda = (centro: number, ancho: number) => Math.exp(-((fase - centro) ** 2) / ancho);
      return .13 + .48 * onda(1.7,.32) + .78 * onda(3.55,.59) + .32 * onda(4.9,.26);
    };
    const nivel = pulso(t);
    this.puerta(c, nivel);
    const aguja = .57 * nivel + .29 * pulso(t - .12) + .14 * pulso(t - .28);
    // Depósito de energía con abrazaderas, mirilla de vidrio y manómetro.
    const metal = c.createLinearGradient(-34,0,34,0);
    metal.addColorStop(0,'#705225'); metal.addColorStop(.18,'#d7a232'); metal.addColorStop(.38,'#ffe494');
    metal.addColorStop(.68,'#edbb4e'); metal.addColorStop(1,'#775223');
    c.fillStyle = metal; c.beginPath(); c.roundRect(-31,-39,62,151,14); c.fill();
    c.strokeStyle = '#58432d'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#354647'; c.fillRect(-21,-47,42,10); c.fillRect(-24,109,48,8);
    c.fillStyle = '#112725'; c.beginPath(); c.roundRect(-21,21,42,78,6); c.fill();
    c.save(); c.clip();
    const carga = 69 * nivel, borde = 95 - carga;
    const luz = c.createLinearGradient(0,borde,0,98);
    luz.addColorStop(0,nivel>.75?'#fff095':'#a2ffe4'); luz.addColorStop(.18,nivel>.75?'#ffc051':'#52e3bd'); luz.addColorStop(1,'#126666');
    c.fillStyle = luz; c.beginPath(); c.moveTo(-20,101);
    for(let x=-20;x<=20;x+=2) c.lineTo(x,borde+1.6*Math.sin(x*.15-t*5));
    c.lineTo(20,101); c.fill();
    c.strokeStyle='#e1fff386'; c.lineWidth=1;
    for(let i=0;i<7;i++){const y=32+i*9; c.beginPath(); c.moveTo(-20,y); c.lineTo(i%2?-15:-12,y); c.stroke();}
    c.fillStyle='#edffff25'; c.fillRect(10,21,4,79); c.restore();
    // La onda recoge la misma señal que llena el depósito.
    c.fillStyle='#243332'; c.beginPath(); c.arc(0,-8,29,0,2*Math.PI); c.fill();
    c.strokeStyle='#e4c078'; c.lineWidth=2; c.stroke();
    c.fillStyle='#f0e2bb'; c.beginPath(); c.arc(0,-8,24,0,2*Math.PI); c.fill();
    for(let i=0;i<=12;i++){
      const a = Math.PI*(.86 + 1.28*i/12);
      c.strokeStyle=i>9?'#b94736':'#625c50'; c.lineWidth=i%3?1:2;
      c.beginPath(); c.moveTo(17*Math.cos(a),-7+17*Math.sin(a)); c.lineTo(21*Math.cos(a),-7+21*Math.sin(a)); c.stroke();
    }
    const a=Math.PI*(.86+1.28*aguja);
    c.strokeStyle='#963925'; c.lineWidth=2.6; c.beginPath(); c.moveTo(-4*Math.cos(a),-7-4*Math.sin(a)); c.lineTo(18*Math.cos(a),-7+18*Math.sin(a)); c.stroke();
    c.fillStyle='#344543'; c.beginPath(); c.arc(0,-7,3,0,Math.PI*2); c.fill();
    c.fillStyle='#183f3b'; c.fillRect(-19,99,38,7);
    c.beginPath();
    for(let i=0;i<=36;i++){
      const y=102.5+2.7*Math.sin(i*.68-t*11)*pulso(t-i*.029);
      if(!i)c.moveTo(-18,y);else c.lineTo(i-18,y);
    }
    c.lineWidth=1; c.strokeStyle='#90ffdb'; c.stroke();
  }
}
