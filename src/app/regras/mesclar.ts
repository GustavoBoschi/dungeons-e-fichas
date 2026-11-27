/**
 * Junta uma versão que chegou de fora com edições locais ainda não gravadas, campo a campo (primeiro nível):
 * o campo que mudou aqui desde a última versão conhecida (`base`) fica como está aqui; o resto vem de fora.
 *
 * Ex.: o jogador muda o nome enquanto o mestre muda o PV, ao mesmo tempo: os dois ficam.
 * Se os dois mudam o mesmo campo (inclusive itens diferentes da mesma lista), vence quem gravar por último.
 */
export function mesclarEdicoes<T extends object>(base: T, local: T, remota: T): T {
  const b = base as Record<string, unknown>;
  const l = local as Record<string, unknown>;
  const resultado: Record<string, unknown> = { ...(remota as Record<string, unknown>) };
  for (const chave of Object.keys(l)) {
    if (JSON.stringify(l[chave]) !== JSON.stringify(b[chave])) resultado[chave] = l[chave];
  }
  return resultado as T;
}
