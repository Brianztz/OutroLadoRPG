# Outro Lado RPG — Vestígios

Plataforma digital da campanha **Outro Lado: Vestígios**, baseada no sistema **Exílio 3.0**. Outro Lado é a campanha e Exílio é o sistema de regras. Vestígios é a única ficha disponível. Os endereços antigos redirecionam para ela, e os dados existentes de Vestígios conservam as mesmas chaves de armazenamento.

## Funcionalidades

- Ficha digital: atributos, perícias, pontos de vida e mentais, inventário, rituais, importação e exportação.
- Escudo do mestre: acompanhamento de personagens, equipamentos, pistas, monstros e bestiário.
- Entrega de itens e pistas mesmo com a ficha fechada, com isolamento entre personagens importados.
- Convites de jogadores, acesso do mestre e overlays para transmissão.

## Desenvolvimento local

Use Node.js 22 (a mesma versão da CI) e npm. Na raiz do repositório:

```sh
npm ci
npm run dev:worker
```

Abra a URL local indicada pelo Wrangler (normalmente http://localhost:8787).
O comando `npm start` inicia o servidor Express legado; para testar o backend atual, prefira o Worker.

| Caminho | Função |
| --- | --- |
| `/` | Portal |
| `/ficha-temporada.html` | Ficha de Vestígios |
| `/mestre-temporada.html` | Escudo do mestre |
| `/acessos.html` | Acessos e convites |
| `/overlay.html` | Overlay |
| `/health` | Verificação do serviço |

## Arquitetura

| Arquivo ou pasta | Responsabilidade |
| --- | --- |
| `public/` | Interface, catálogo, bestiário e recursos estáticos |
| `public/temporada/sheet.js` | Estado, controles e regras da ficha |
| `public/temporada/sync.js` | Salvamento, importação e sincronização |
| `public/native-client.js` | Cliente da API nativa |
| `src/worker.js` | Entrada do Cloudflare Worker |
| `wrangler.jsonc` | Configuração do Worker e Durable Objects |
| `tests/` | Testes automatizados |
| `server.js` | Servidor Express/Socket.IO legado |

O armazenamento ativo configurado no Worker usa Durable Objects com SQLite. O adaptador `public/firebase-client.js` mantém o nome histórico por compatibilidade com as páginas e acessa a API do Worker.

## Testes e publicação

```sh
npm test
node --test tests/offline-master-delivery.test.cjs
npx wrangler deploy --dry-run
```

Acompanhe os resultados em [GitHub Actions](https://github.com/Brianztz/OutroLadoRPG/actions). Antes de publicar, execute a suíte completa e o dry-run; falhas devem ser investigadas, não ignoradas. Com autorização e credenciais adequadas, `npm run deploy` publica o Worker. O dry-run não publica.

Validação manual em uma mesa de teste, sem usar fichas reais:

1. Abra o portal, autentique mestre e jogador e confirme o acesso correto.
2. Importe e exporte uma ficha, recarregue e confira PV, PM, atributos e inventário.
3. Feche a ficha e envie um item e uma pista pelo mestre; reabra e confirme a entrega única.
4. Importe outra ficha e confirme que ela não herda as entregas anteriores; envie uma nova entrega e confira.
5. Verifique bestiário, overlays e layout em desktop e celular.
6. Confira o endpoint `/health` e os logs de produção após a publicação.

Não publique credenciais, chaves privadas, códigos de acesso ou backups de jogadores. Não use dados reais em testes. Evite alterações de esquema ou exclusões de armazenamento sem revisão e backup.

Mais informações na [documentação de Vestígios](docs/vestigios.md).

## Ficha avulsa e entrada na mesa

No portal, escolha **Criar / abrir ficha sem mesa**. A ficha avulsa funciona sem sessão de mesa e fica isolada no armazenamento local do navegador. Ela não envia rolagens, pistas ou itens ao mestre. Exporte um backup JSON para transportar a ficha entre dispositivos ou evitar perda caso os dados do navegador sejam apagados.

No escudo, abra **Convidar jogador**, informe um nome opcional, clique em **Gerar link** e copie o convite individual. O jogador cria o login vinculado ao convite. Na ficha da mesa, em **Ajustes**, escolha **Usar ficha avulsa** (quando houver uma no mesmo navegador) e confirme a substituição da ficha atual. A original permanece local. Em outro dispositivo, use **Importar ficha** com o backup JSON. Recuperação de convites existentes continua em Gerenciar acessos.

## Múltiplas mesas do mestre

A conta de mestre conserva a mesa principal existente. Após o login, o portal mostra **Minhas mesas**: selecione uma delas e abra o Escudo do Mestre, ou informe o nome e confirme a senha para criar outra (até 50 por conta). Cada mesa possui código próprio, sessão, jogadores, convites, pistas e estado de combate separados. O botão de voltar ao menu do escudo permite escolher outra mesa após entrar na conta. Senhas não são persistidas para essa seleção. Os caches locais antigos são migrados apenas para a última mesa anteriormente usada, quando identificável. Nenhuma mesa existente é excluída.

## Sessão da conta e várias mesas do jogador

O login gera uma sessão opaca, HttpOnly e segura com duração de oito horas. Criar ou alternar mesas não exige nova senha enquanto essa sessão está válida. Jogadores podem aceitar um convite adicional com a conta conectada ou usando seu usuário e senha existentes; a lista de mesas e o código da ficha de cada associação são independentes. As contas antigas mantêm a primeira mesa. Um convite já utilizado por outra conta não pode ser reaproveitado, salvo quando o mestre renova o acesso. Voltar ao portal não encerra a sessão; **Trocar conta** a encerra.

## Jogadores sem login

Jogadores abrem o convite individual e entram diretamente na ficha. O servidor guarda uma sessão de acesso por mesa em cookie seguro HttpOnly por 90 dias, invalidada quando o mestre renova ou revoga a chave. O menu de jogador lista as mesas lembradas neste navegador (somente código e nome, sem chaves). Em outro aparelho, use o convite original. Contas antigas permanecem válidas e podem migrar seus acessos ao entrar uma vez. Remover uma mesa do navegador encerra apenas o acesso local, não apaga a ficha. A autenticação de mestre continua obrigatória.

## Convite único por mesa

No escudo, escolha **Obter link da mesa** e envie o mesmo endereço a todos. O servidor gera uma ficha independente para cada novo navegador e mantém a identidade ao reabrir com a sessão válida. O convite nunca autoriza selecionar a ficha de outro jogador. **Renovar link** invalida o convite anterior sem remover personagens ou sessões existentes. Convites individuais continuam disponíveis em Gerenciar acessos para recuperar personagens. Em outro navegador, o link comum cria uma ficha nova; para recuperar uma ficha antiga, peça ao mestre seu acesso individual. Limites de segurança: 30 novas entradas por hora e 200 novas identidades por mesa via link comum.

## Gerenciamento da ficha

A lista de habilidades adquiridas oferece registro de uso e desconto do custo explícito (PM ou PD conforme o livro atualmente publicado), com confirmação do custo efetivo e limites por período. O jogador avança turno/rodada/cena/confronto/investigação conforme o mestre. Efeitos narrativos e descontos condicionais continuam sob decisão do mestre. Condições manuais permitem indicar perícia e modificador acordados, com duração e remoção; não introduzem penalidades oficiais novas. O painel reúne recuperação curta/longa existente, evolução, notas sincronizadas com a ficha e histórico limitado a 80 registros. Jogadores conectados podem gerar um link privado de recuperação separado do convite compartilhado; apenas seu hash fica no servidor, e um novo link invalida o anterior. A renovação individual do mestre invalida os links de recuperação antigos.

## Escudo do Mestre: Campanha e referência

A aba Campanha reúne sessões, mistérios e NPCs privados, com vínculos entre registros e pistas. Os registros ficam na nuvem da mesa, com revisão para evitar sobrescrever alterações concorrentes. A aba Regras inclui condições oficiais e referência rápida. Cena e apresentação compartilham apenas título/texto/imagem explicitamente publicados; cada ficha conectada consulta a mesa periodicamente e libera usos por cena uma vez por identificador de cena. Imagens são comprimidas para limitar o tráfego. O mestre encerra a apresentação sem remover pistas já enviadas. O acesso ao caderno privado é exclusivo do mestre.

### Kits de ocupação

Selecionar uma ocupação na ficha da temporada concede de um a três equipamentos conforme a profissão e, na primeira concessão, uma bolsa equipada. Os kits contêm somente itens do Livro Básico que já possuem ilustrações no projeto. Objetos pessoais não ilustrados não são mais adicionados. Somente Policial, Militar e Vigilante recebem proteção leve de origem. Os demais kits podem ter menos itens, evitando armas e proteções sem justificativa. O registro acompanha a ficha nos backups e na sincronização. Ao trocar de ocupação em qualquer IP, o kit anterior é substituído automaticamente: retira-se apenas uma unidade de cada item identificado no registro original, preservando itens externos e unidades extras. Escolher Nenhum retira o kit; selecionar a mesma ocupação não reabastece. Se faltar espaço, a troca inteira é cancelada sem perda de itens. Importações e carregamentos não distribuem itens automaticamente. Armas e proteção do kit usam as regras do Exílio 3.0, sem alterar itens legados. Kits antigos podem ser atualizados por seleção explícita da ocupação; na revisão da mesma ocupação de um kit v2, apenas as peças de origem não previstas no kit atual são retiradas, sem repor itens consumidos ou descartados; dados antigos não são apagados ao abrir ou importar. A concessão respeita os espaços e preserva os outros itens.

### Proteção equipada e Defesa

A Defesa exibida na ficha e enviada ao mestre inclui a proteção equipada: leve +4 ou pesada +8, conforme a regra atual da temporada. A base é armazenada separadamente; equipar, trocar ou remover a peça recalcula o total sem acumular bônus. A proteção média foi retirada do catálogo oficial; registros antigos permanecem no inventário, sem bônus e sem possibilidade de equipá-los novamente.
