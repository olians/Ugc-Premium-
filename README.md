# UGC Premium — Estúdio de briefing

Estúdio gratuito, em português, para criar briefings e prompts de vídeo UGC realista. Ele não gera vídeos: prepara o material para a IA de vídeo ou de imagem de sua escolha.

## Recursos
- Presets editáveis de personagem, produto e cenário; exemplo pronto para explorar.
- Formatos 9:16, 16:9 e 1:1; câmera selfie, fixa ou POV.
- Roteiro em português com duração, estimativa de palavras e distribuição proporcional dos tempos.
- Prompt de vídeo e foto master atualizados ao editar, com opção de fala exata.
- Fotos de pessoa e produto, numeradas na ordem de anexação.
- Exportação de PDF (mesmo sem fotos), cópia de prompt e rascunho local.
- Sem conta, analytics, API de IA ou upload para servidor. As fotos ficam em memória até fechar/recarregar; o texto fica no armazenamento local. Use apenas imagens autorizadas e alegações verificáveis.

## Desenvolvimento
Node.js 24+ e npm.
```bash
npm ci
npm test
npm run dev
npm run build
```
O resultado do build está em `dist/`. Para GitHub Pages, selecione **GitHub Actions** em Settings → Pages; o workflow em `.github/workflows/deploy.yml` testa, compila e publica a branch main. O build usa caminhos relativos, compatíveis também com páginas de projeto.

## Como usar
1. Descreva o produto e preencha o personagem e a cena.
2. Escolha câmera, formato e duração. Defina a fala e consulte o medidor.
3. Anexe referências, se necessário, e copie o prompt ou exporte o PDF.
4. Envie o prompt e as imagens originais na ordem indicada à IA de sua escolha.

A estimativa de fala não garante o resultado gerado: cada modelo adota limites e comportamentos próprios. Confira o vídeo final, os direitos das referências e eventuais regras de identificação de conteúdo sintético.

## Estrutura
- `src/components/studio.tsx` — interface
- `src/lib/brief.ts` — regras e geração de prompts
- `src/lib/pdf.ts` — exportação PDF
- `tests/brief.test.mjs` — testes de regressão
