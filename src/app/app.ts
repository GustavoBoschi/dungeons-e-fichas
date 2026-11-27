import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TemaService } from './servicos/tema.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  // Criado já na abertura para o tema acompanhar o que estiver salvo.
  protected readonly tema = inject(TemaService);
}
