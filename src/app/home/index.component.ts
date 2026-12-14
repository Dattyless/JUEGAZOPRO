import { Component } from '@angular/core';
import datos from '../../assets/data/Enemigos.json';

@Component({
  selector: 'app-index',
  template: `
    <header>
      <h2 id="titulo-indice">Índice de enemigos y jefes</h2>
      <form method="dialog"><button type="submit">Cerrar</button></form>
    </header>
    @for (grupo of grupos; track grupo.titulo) {
      <section>
        <h3>{{ grupo.titulo }}</h3>
        <div class="fichas">
          @for (enemigo of grupo.lista; track enemigo.nombre) {
            <figure>
              <img [src]="enemigo.imagen" alt="" loading="lazy" />
              <figcaption>{{ enemigo.nombre }}</figcaption>
            </figure>
          }
        </div>
      </section>
    }
  `,
  styles: `
    header { position: sticky; top: 0; display: flex; align-items: center; justify-content: space-between;
      gap: 1rem; background: #16351f; padding: 1rem; z-index: 1; }
    h2, figure { margin: 0; }
    h2, h3 { font-family: Cinzel, Georgia, serif; }
    h2 { font-size: clamp(1.1rem, 3vw, 1.65rem); }
    button { color: #163016; background: #b8e986; border-radius: .4rem; padding: .6rem .9rem; }
    section { padding: 0 1rem 1rem; }
    h3 { color: #b8e986; }
    .fichas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(8rem, 100%), 1fr)); gap: .75rem; }
    figure { background: #102a19; border: 1px solid #406a45; border-radius: .6rem; overflow: hidden; }
    img { display: block; width: 100%; aspect-ratio: 1; object-fit: contain; }
    figcaption { padding: .6rem; }
  `,
})
export class IndexComponent {
  readonly grupos = [
    { titulo: 'Zona 1 · Enemigos', lista: datos.Zona1 },
    { titulo: 'Zona 1 · Jefes', lista: datos.Zona1Bosses },
    { titulo: 'Zona 2 · Enemigos', lista: datos.Zona2 },
    { titulo: 'Zona 2 · Jefes', lista: datos.Zona2Bosses },
  ];
}
