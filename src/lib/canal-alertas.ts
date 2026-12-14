// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Observer (GoF) no sistema de alertas — lado do navegador.
 *
 * Subject: `CanalDeAlertas`. Quem muda um alerta (a tela Alertas) ou marca avisos como lidos (o sino)
 * publica a mudança aqui, sem saber quem está na tela.
 * Observers: quem mostra dados de alertas se inscreve e se atualiza na hora (contadores do topo, lista do sino,
 * lista de alertas, painel do Início), em vez de esperar a próxima consulta de 1 minuto.
 *
 * A mesma mudança também é repassada às outras abas do mesmo navegador (BroadcastChannel), para que o sino de
 * todas atualize. Nada aqui fala com o servidor: os observadores voltam a consultá-lo pelas funções de sempre.
 */

/** "escala": a escala de alertas do site mudou (o mapa, as previsões e a emissão de alertas releem a regra ativa). */
export type MudancaDeAlerta = { acao: "emitido" | "editado" | "status" | "excluido" | "lidas" | "escala" };

export type ObservadorDoCanal = (mudanca: MudancaDeAlerta) => void;

/** O mínimo de um BroadcastChannel que o canal usa (permite trocar por um falso nos testes). */
export type PonteEntreAbas = {
  postMessage(mensagem: unknown): void;
  onmessage: ((evento: { data: unknown }) => void) | null;
};

const ACOES = new Set(["emitido", "editado", "status", "excluido", "lidas", "escala"]);

function ehMudanca(dado: unknown): dado is MudancaDeAlerta {
  return typeof dado === "object" && dado !== null && ACOES.has((dado as { acao?: unknown }).acao as string);
}

function ponteDoNavegador(nome: string): PonteEntreAbas | null {
  if (typeof BroadcastChannel === "undefined") return null;
  return new BroadcastChannel(nome) as unknown as PonteEntreAbas;
}

export class CanalDeAlertas {
  private readonly observadores = new Set<ObservadorDoCanal>();
  /** undefined = ainda não aberta; null = indisponível (servidor ou navegador antigo). */
  private ponte: PonteEntreAbas | null | undefined;
  private readonly nomeDaPonte: string;
  private readonly abrir: (nome: string) => PonteEntreAbas | null;

  constructor(nomeDaPonte = "f-pluvia-alertas", abrir: (nome: string) => PonteEntreAbas | null = ponteDoNavegador) {
    this.nomeDaPonte = nomeDaPonte;
    this.abrir = abrir;
  }

  /** Inscreve um observador e devolve a função que cancela a inscrição (cabe direto no retorno de um useEffect). */
  inscrever(observador: ObservadorDoCanal): () => void {
    this.observadores.add(observador);
    this.abrirPonte();
    return () => {
      this.observadores.delete(observador);
    };
  }

  /** Publica uma mudança: avisa os observadores desta aba e repassa às outras abas. */
  publicar(mudanca: MudancaDeAlerta): void {
    this.avisar(mudanca);
    this.abrirPonte()?.postMessage(mudanca);
  }

  private avisar(mudanca: MudancaDeAlerta): void {
    for (const observador of [...this.observadores]) {
      try {
        observador(mudanca);
      } catch (erro) {
        // Um observador com defeito não impede os outros de se atualizarem.
        console.warn("[alertas] observador falhou", erro);
      }
    }
  }

  private abrirPonte(): PonteEntreAbas | null {
    if (this.ponte === undefined) {
      this.ponte = this.abrir(this.nomeDaPonte);
      if (this.ponte) {
        this.ponte.onmessage = (evento) => {
          if (ehMudanca(evento.data)) this.avisar(evento.data); // mensagem de outra aba: valida antes
        };
      }
    }
    return this.ponte;
  }
}

/** Canal único do app. */
export const canalDeAlertas = new CanalDeAlertas();
