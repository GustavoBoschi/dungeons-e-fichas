import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ContaService } from './conta.service';

/**
 * Toda página, menos a de entrar, pede a conta quando há Firebase: sem ninguém dentro, vai para a tela de entrar e
 * volta para a página pedida depois (`?voltar=`). Sem Firebase não há contas, e tudo abre.
 */
export const exigirConta: CanActivateFn = async (_rota, estado) => {
  const conta = inject(ContaService);
  const router = inject(Router);
  if (!conta.disponivel) return true;
  await conta.esperarPronta();
  if (conta.usuario()) return true;
  return router.createUrlTree(['/entrar'], { queryParams: { voltar: estado.url } });
};
