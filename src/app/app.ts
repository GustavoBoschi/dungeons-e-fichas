import { Component, effect, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { ContaService } from './servicos/conta.service';
import { TemaService } from './servicos/tema.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class App {
  // Criado já na abertura para o tema acompanhar o que estiver salvo.
  protected readonly tema = inject(TemaService);

  constructor() {
    const conta = inject(ContaService);
    const router = inject(Router);
    // Saiu da conta (em "Sua conta", ou porque a sessão acabou): a página aberta não vale mais sem ela. Só a
    // passagem de "com conta" para "sem conta" conta; quem abre o site sem conta é levado pelas rotas (`exigirConta`).
    let tinhaConta = !!conta.usuario();
    effect(() => {
      const temConta = !!conta.usuario();
      const saiu = tinhaConta && !temConta && conta.pronta();
      tinhaConta = temConta;
      const url = router.url;
      // Antes da primeira navegação terminar, quem decide é a rota (ela guarda o `?voltar=` certo).
      if (saiu && router.navigated && !url.startsWith('/entrar')) {
        router.navigate(['/entrar'], { queryParams: url === '/' ? {} : { voltar: url } });
      }
    });
  }
}
