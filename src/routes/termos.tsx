// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute, Link } from "@tanstack/react-router";
import { Contato, DocumentoLegal, Secao } from "@/components/documento-legal";

export const Route = createFileRoute("/termos")({
  head: () => ({ meta: [{ title: "Termos de Serviço · F-PluvIA Metropolitan" }] }),
  component: Termos,
});

function Termos() {
  return (
    <DocumentoLegal titulo="Termos de Serviço">
      <Secao titulo="1. Aceitação">
        <p>
          Ao criar uma conta ou usar o F-PluvIA Metropolitan, você concorda com estes termos e com a{" "}
          <Link to="/privacidade" className="text-brand underline">
            Política de Privacidade
          </Link>
          .
        </p>
      </Secao>

      <Secao titulo="2. Um projeto acadêmico e experimental">
        <p>
          O F-PluvIA Metropolitan é um projeto de APS e de TCC do IFCE, campus Maracanaú. As previsões são geradas por
          modelos de inteligência artificial a partir de dados de satélite e são exibidas em modo reprodução do teste
          cego de 2026, não em tempo real.
        </p>
        <p>
          <strong>
            Os alertas deste sistema não são avisos oficiais e não substituem os da Defesa Civil, do INMET ou da Funceme.
          </strong>{" "}
          Em situação de risco, siga as orientações oficiais e ligue para a Defesa Civil (199) ou para o Corpo de
          Bombeiros (193).
        </p>
      </Secao>

      <Secao titulo="3. Contas e papéis">
        <ul>
          <li>Cada conta é pessoal. Use informações verdadeiras e não compartilhe sua senha.</li>
          <li>
            Novas contas entram como usuário comum. Os papéis de pesquisador, operador e administrador dependem do e-mail
            confirmado pelo Google ou de atribuição do administrador.
          </li>
          <li>O administrador pode desativar contas que descumpram estes termos.</li>
        </ul>
      </Secao>

      <Secao titulo="4. Uso aceitável">
        <ul>
          <li>Não tente acessar dados ou funções que o seu papel não permite.</li>
          <li>Não tente burlar a autenticação nem sobrecarregar o servidor.</li>
          <li>Quem opera alertas deve usá-los só para os fins do projeto, sem emitir alertas falsos ou enganosos.</li>
        </ul>
      </Secao>

      <Secao titulo="5. Disponibilidade">
        <p>
          O sistema roda em infraestrutura gratuita e é oferecido como está, sem garantia de funcionamento contínuo. Ele
          pode ficar fora do ar, mudar ou ser encerrado ao fim do projeto, e os dados podem ser apagados nesse momento.
        </p>
      </Secao>

      <Secao titulo="6. Responsabilidade">
        <p>
          As previsões têm erro, que é medido e publicado nas próprias telas do sistema. O projeto e o seu autor não se
          responsabilizam por decisões tomadas com base nelas.
        </p>
      </Secao>

      <Secao titulo="7. Propriedade intelectual">
        <p>
          O código, o artigo e a marca F-PluvIA Metropolitan são do autor do projeto. Os dados de precipitação são do
          produto IMERG, da NASA e da JAXA, usados conforme a política de dados abertos dessas agências.
        </p>
      </Secao>

      <Secao titulo="8. Lei aplicável e contato">
        <p>
          Estes termos seguem a legislação brasileira. Dúvidas, fale conosco <Contato />.
        </p>
      </Secao>
    </DocumentoLegal>
  );
}
