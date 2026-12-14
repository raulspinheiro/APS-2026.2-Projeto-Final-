// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import type { Profile } from "@/lib/domain";

/**
 * Adapter (GoF).
 *
 * Adaptee: sessão do F-Pluvia enviado em anexo — Better Auth, id verificado,
 * perfil ligado pelo e-mail. O restante do sistema não vê essa sessão.
 * Target: perfil ativo (e administrador) que mapa, previsões, alertas e dados
 * já consomem. Trocar o login não exige mudar essas telas.
 */
export type SessaoFpluvia = {
  buscarPerfil(userId: string): Promise<Profile | null>;
};

export function adaptarAutenticacao(sessao: SessaoFpluvia) {
  async function exigirAtivo(userId: string): Promise<Profile> {
    const profile = await sessao.buscarPerfil(userId);
    if (!profile || !profile.linked) throw new Error("Unauthorized");
    if (profile.status !== "ativo") throw new Error("Conta inativa");
    return profile;
  }

  async function exigirAdmin(userId: string): Promise<Profile> {
    const profile = await exigirAtivo(userId);
    if (profile.role !== "administrador") throw new Error("Acesso negado");
    return profile;
  }

  return { exigirAtivo, exigirAdmin };
}
