# UGC Premium 2.0 — Estúdio de pré-produção

[**Abrir o estúdio gratuito**](https://olians.github.io/Ugc-Premium-/)

Estúdio gratuito e sem login para preparar briefings, storyboards e prompts de vídeo UGC. O site funciona no navegador, sem API de IA, analytics ou envio de referências a servidores. **Não gera vídeos ou imagens:** o material exportado é destinado à sua IA de escolha.

## Recursos da versão 2.0

- Briefing da versão 1.0 preservado: personagem, produto, referências, câmera, formato, roteiro, estimativa de duração, prompt de vídeo e foto master.
- Campanhas com três estruturas narrativas iniciais (3, 4 ou 5 cenas) e até 30 cenas editáveis.
- Storyboard esquemático, linha do tempo, enquadramentos, movimentos de câmera, ação, fala e transição; reorganização e duplicação de cenas.
- Perfis de escrita de prompts para Google Veo, Sora, Kling, Seedance e modelos genéricos.
- Ficha de consistência compartilhada entre cenas, com referências autorizadas de pessoa e produto.
- Biblioteca local de briefings, campanhas e personagens reutilizáveis; backup JSON e importação como cópias.
- Interface em português, inglês e espanhol; seleção independente do idioma falado. Alterar o idioma não traduz automaticamente textos já escritos. As instruções de direção são em inglês.
- Cópia individual ou em lote de prompts, TXT e PDF com plano de filmagem, ficha de consistência e prompts por cena.

## Como usar

1. Preencha um briefing: descreva fielmente o produto, personagem e referências.
2. Escolha formato, câmera, modelo, duração e fala; confira o medidor de palavras.
3. Abra Campanhas, escolha uma estrutura narrativa e revise as cenas geradas a partir do briefing.
4. Ajuste cada cena, mantenha referências e continuidade, salve o projeto e exporte os prompts.
5. Gere clipes separadamente na ferramenta escolhida, anexando as referências originais na ordem indicada. Confira os resultados e monte o vídeo final.

As estruturas são geradas por regras locais editáveis, não por inferência de IA. Os quadros do storyboard são guias de enquadramento, não imagens geradas. Perfis de modelo orientam a escrita, mas não garantem compatibilidade de duração, consistência visual, aceitação de referência ou resultado. Confira os limites na interface da ferramenta de IA. Use apenas imagens autorizadas e alegações verificáveis.

## Privacidade e armazenamento

Rascunhos de texto e itens da biblioteca permanecem no armazenamento local do navegador. As imagens dos rascunhos ficam na sessão; podem ser guardadas na biblioteca apenas com a opção explícita de incluir fotos. O backup JSON inclui os itens salvos e suas fotos, quando existentes. Guarde seu backup em local seguro: limpar os dados do site, trocar de navegador ou dispositivo pode apagar ou impedir o acesso à biblioteca local.

## Desenvolvimento

Node.js 24+ e npm.
```bash
npm ci
npm test
npm run dev
npm run build
```

O resultado do build está em `dist/`. Para GitHub Pages, selecione **GitHub Actions** em Settings → Pages. O workflow em `.github/workflows/deploy.yml` testa, compila e publica a branch main, usando caminhos relativos.

## Estrutura

- `src/components/workspace.tsx` — aplicação, biblioteca e navegação
- `src/components/studio.tsx` — briefing individual
- `src/components/campaign-editor.tsx` — storyboard e direção de campanha
- `src/lib/brief.ts` — regras e prompts do briefing
- `src/lib/campaign.ts` — cenas, continuidade e prompts de campanha
- `src/lib/workspace.ts` — persistência local, exportação e referências
- `src/lib/i18n.ts` — internacionalização
- `src/lib/pdf.ts` — exportação PDF
- `tests/` — testes de regressão
