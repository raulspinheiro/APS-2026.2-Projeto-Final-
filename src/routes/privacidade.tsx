// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

import { createFileRoute } from "@tanstack/react-router";
import { Contato, DocumentoLegal, Secao } from "@/components/documento-legal";

export const Route = createFileRoute("/privacidade")({
  head: () => ({ meta: [{ title: "Política de Privacidade · F-PluvIA Metropolitan" }] }),
  component: Privacidade,
});

function Privacidade() {
  return (
    <DocumentoLegal titulo="Política de Privacidade">
      <Secao titulo="1. Quem somos">
        <p>
          O F-PluvIA Metropolitan é um sistema acadêmico de previsão de chuva e alerta de inundações para a Região
          Metropolitana de Fortaleza, desenvolvido no IFCE, campus Maracanaú, como projeto de APS e de TCC. O autor do
          projeto é o responsável pelos dados tratados aqui. Fale com ele <Contato />.
        </p>
      </Secao>

      <Secao titulo="2. Dados que guardamos">
        <ul>
          <li>
            <strong>Conta:</strong> nome, e-mail e foto. Ao entrar com o Google, recebemos só esses três dados e a
            confirmação de que o e-mail é verificado. Não acessamos Gmail, Drive, contatos nem outros dados da sua conta
            Google. No cadastro por e-mail e senha, a senha é guardada apenas como hash, nunca em texto.
          </li>
          <li>
            <strong>Perfil:</strong> papel no sistema (comum, pesquisador, operador ou administrador), situação da
            conta, município acompanhado, preferências de aviso e, se você preencher, instituição, telefone, curso e
            ocupação. Também guardamos a data de cadastro e a do último acesso.
          </li>
          <li>
            <strong>Sessão:</strong> um cookie de sessão e, junto com ela, o endereço IP e o navegador usados no login.
            O Google também devolve tokens de acesso, guardados só para concluir a autenticação.
          </li>
          <li>
            <strong>Uso do sistema:</strong> quais avisos de alerta você leu. Para quem opera alertas, cada emissão,
            edição ou exclusão fica registrada com o nome de quem fez, para auditoria.
          </li>
        </ul>
      </Secao>

      <Secao titulo="3. Para que usamos">
        <p>
          Para identificar você, definir o que cada papel pode fazer, mostrar os alertas do seu município e manter o
          histórico de auditoria dos alertas. Não vendemos dados, não exibimos publicidade e não usamos seus dados para
          traçar perfis.
        </p>
      </Secao>

      <Secao titulo="4. Com quem os dados são compartilhados">
        <ul>
          <li>
            <strong>Google:</strong> só quando você escolhe entrar com o Google, para fazer o login.
          </li>
          <li>
            <strong>Oracle Cloud:</strong> hospeda o servidor e o banco de dados, no Brasil.
          </li>
          <li>
            <strong>Sala de operação:</strong> ao entrar na sala ao vivo do Mapa de Alertas, os servidores públicos de
            conexão (STUN) do Google e da Cloudflare veem o seu endereço IP; o conteúdo da sala vai direto entre os
            navegadores dos participantes.
          </li>
        </ul>
        <p>Não há outros destinatários. Os dados de chuva vêm do produto IMERG, da NASA e da JAXA, e não envolvem pessoas.</p>
      </Secao>

      <Secao titulo="5. Cookies">
        <p>
          Usamos apenas cookies essenciais de sessão, que mantêm você conectado. Não há cookies de análise, de
          publicidade ou de terceiros.
        </p>
      </Secao>

      <Secao titulo="6. Segurança e por quanto tempo guardamos">
        <p>
          O acesso é sempre por HTTPS, e cada permissão é conferida no servidor. Os dados ficam guardados enquanto a sua
          conta existir ou até o fim do projeto acadêmico, o que vier primeiro. O registro de auditoria dos alertas é
          mantido pelo mesmo período.
        </p>
      </Secao>

      <Secao titulo="7. Seus direitos">
        <p>
          Pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode pedir acesso, correção ou exclusão dos seus
          dados. Parte do perfil pode ser corrigida por você mesmo, na página Perfil. Para os demais pedidos, inclusive
          excluir a conta, fale conosco <Contato />. Você também pode retirar a permissão dada ao Google em{" "}
          <a className="text-brand underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            myaccount.google.com/permissions
          </a>
          .
        </p>
      </Secao>

      <Secao titulo="8. Mudanças nesta política">
        <p>Se esta política mudar, a data de atualização no topo da página muda junto.</p>
      </Secao>
    </DocumentoLegal>
  );
}
