// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Observer (GoF) no sistema de alertas — lado do servidor.
 *
 * Subject: `CentralDeAlertas`. As funções de servidor que mudam um alerta (emitir, editar, mudar o status,
 * excluir) só publicam o que aconteceu; não sabem quem reage a isso.
 * Observers: cada reação é um observador inscrito na central, com uma única responsabilidade
 * (avisar os usuários pelo sino, gravar o registro de auditoria; amanhã, e-mail ou push sem mexer nas
 * funções de servidor).
 *
 * Regras:
 * - os observadores são avisados na ORDEM DE INSCRIÇÃO e um por vez (um pode depender do efeito do anterior,
 *   como a auditoria, que conta os avisos criados antes dela);
 * - um erro interrompe a cadeia e sobe para quem publicou, como acontecia quando tudo era chamado em linha;
 * - a central é pura (sem banco e sem React): o acesso ao banco chega no `contexto` de cada evento.
 */

export type AcaoAlerta = "emitido" | "editado" | "status" | "excluido";

export type AutorAlerta = { userId: string; name: string; email: string };

export type EventoAlerta<C> = {
  acao: AcaoAlerta;
  idAlerta: number;
  idMunicipio: number;
  /** Texto legível da mudança, usado no registro de auditoria. */
  detalhe: string;
  autor: AutorAlerta;
  /** O que os observadores precisam para agir (no servidor, a conexão com o banco). */
  contexto: C;
};

export interface ObservadorDeAlerta<C> {
  readonly nome: string;
  atualizar(evento: EventoAlerta<C>): void | Promise<void>;
}

export class CentralDeAlertas<C> {
  private observadores: ObservadorDeAlerta<C>[] = [];

  /** Inscreve um observador (uma vez só) e devolve a função que cancela a inscrição. */
  inscrever(observador: ObservadorDeAlerta<C>): () => void {
    if (!this.observadores.includes(observador)) this.observadores.push(observador);
    return () => this.cancelar(observador);
  }

  cancelar(observador: ObservadorDeAlerta<C>): void {
    this.observadores = this.observadores.filter((o) => o !== observador);
  }

  /** Nomes dos observadores inscritos, na ordem em que serão avisados. */
  inscritos(): string[] {
    return this.observadores.map((o) => o.nome);
  }

  /** Avisa todos os observadores, um por vez, na ordem de inscrição. */
  async notificar(evento: EventoAlerta<C>): Promise<void> {
    for (const observador of [...this.observadores]) {
      await observador.atualizar(evento);
    }
  }
}
