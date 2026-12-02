import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { BarraApp } from '../../componentes/barra-app';
import { Personagem } from '../../modelos/personagem';
import { caDoPersonagem } from '../../regras/calculos';
import { linkDaFicha } from '../../regras/links';
import { inicialDoNome, porcentagemDaVida, racaEClasse } from '../../regras/retrato';
import { FichasService } from '../../servicos/fichas.service';
import { ContaService } from '../../servicos/conta.service';
import { NuvemService } from '../../servicos/nuvem.service';

@Component({
  selector: 'app-lista',
  imports: [RouterLink, BarraApp],
  templateUrl: './lista.html',
})
export class ListaPagina {
  protected readonly fichas = inject(FichasService);
  protected readonly nuvem = inject(NuvemService);
  protected readonly conta = inject(ContaService);
  protected readonly caDoPersonagem = caDoPersonagem;
  /** Id da ficha cujo link acabou de ser copiado. */
  protected readonly copiada = signal<string | null>(null);
  private readonly router = inject(Router);

  /** Id da ficha esperando confirmação de exclusão (sem `confirm()`: a confirmação fica na página). */
  protected readonly confirmando = signal<string | null>(null);
  protected readonly erro = signal('');

  protected nova(): void {
    const p = this.fichas.criar();
    this.router.navigate(['/ficha', p.id]);
  }

  protected excluir(id: string): void {
    this.fichas.excluir(id);
    this.confirmando.set(null);
  }

  /** Link para o mestre pôr a ficha na mesa dele. */
  protected async copiarLink(p: Personagem): Promise<void> {
    this.fichas.publicar(p);
    const link = linkDaFicha(p.id);
    try {
      await navigator.clipboard.writeText(link);
      this.copiada.set(p.id);
      setTimeout(() => this.copiada.set(null), 2000);
    } catch {
      prompt('Copie o link da ficha:', link);
    }
  }

  protected exportar(p: Personagem): void {
    const blob = new Blob([this.fichas.exportar(p)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(p.nome || 'ficha').replace(/[\\/:*?"<>|]/g, '')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  protected async importar(evento: Event): Promise<void> {
    const campo = evento.target as HTMLInputElement;
    const arquivo = campo.files?.[0];
    campo.value = '';
    if (!arquivo) return;
    try {
      this.fichas.importar(await arquivo.text());
      this.erro.set('');
    } catch {
      this.erro.set(`"${arquivo.name}" não é uma ficha exportada por este site.`);
    }
  }

  protected inicial(p: Personagem): string {
    return inicialDoNome(p.nome);
  }

  protected racaEClasse(p: Personagem): string {
    return racaEClasse(p);
  }

  protected vida(p: Personagem): number | null {
    return porcentagemDaVida(p);
  }
}
