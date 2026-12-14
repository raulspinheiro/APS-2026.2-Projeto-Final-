// APS - IFCE Maracanaú 2026.2 Raul Santiago Pinheiro Profº C. H. Leitão C.

/**
 * Login local por e-mail e senha (no banco do Better Auth deste app, sem o
 * intermediário de login da plataforma de origem).
 *
 * No modelo original vinha desligado. Para ligar: definir `emailAndPasswordEnabled`
 * como `true` abaixo e montar os formulários de cadastro e de entrada com
 * `authClient.signUp.email` e `authClient.signIn.email`, de `@/lib/auth/client`.
 *
 * O modelo pedia para não editar `server.ts` para isso. No F-PluvIA, este
 * interruptor está ligado, e o `server.ts` também registra o Google direto (v5.2).
 */
// Ligado para a interface rodar fora da plataforma de origem (VS Code local e Oracle Cloud), onde o intermediário de
// login com Google não aceita o endereço de retorno. O formulário fica em components/entry-screen.tsx.
export const emailAndPasswordEnabled = true;
