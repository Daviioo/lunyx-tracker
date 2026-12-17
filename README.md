# Lunyx Tracker — Netlify

Versão adaptada para Netlify (site estático + Netlify Functions + Netlify Blobs). Não usa VPS, Docker, Flask ou SQLite.

## Variáveis necessárias no Netlify
Configure em **Project configuration → Environment variables**:
- `ADMIN_PASSWORD`: senha forte do painel.
- `DISCORD_WEBHOOK_URL`: webhook privado do Discord (gere um novo se o anterior foi exposto).

As duas variáveis precisam ter escopo **Functions** (ou All scopes). Depois de alterar variáveis, faça um novo deploy.

## Publicação
1. Descompacte este ZIP.
2. Envie a pasta para um repositório GitHub.
3. No Netlify, importe esse repositório.
4. Build command: deixe vazio. Publish directory: `public`. Functions directory: `netlify/functions`.
5. Configure as duas variáveis acima e publique.

## Uso
- `/admin.html`: painel protegido por senha, para criar e excluir links individuais.
- Os links são publicados em `/t/TOKEN`.
- A página informa o registro de IP, horário e user-agent e exige consentimento antes de registrar.
- A câmera exige uma autorização separada, não marcada por padrão, e o clique abre a permissão oficial do navegador. Após a permissão, a foto é capturada automaticamente, sem segundo clique, e enviada ao webhook configurado. A câmera é desligada logo após a captura.
- A pessoa pode recusar a câmera e concluir sem foto.

## Limites e observações
- A câmera só funciona em HTTPS e depende do suporte do navegador/dispositivo.
- O Netlify Functions possui limite de payload; a função limita imagens a 2 MB.
- O app envia a foto autorizada ao Discord. Não armazena arquivos de imagem no painel.
- O painel mostra links e contagem de acessos, não miniaturas das fotos.
- Antes de usar publicamente, informe finalidade, responsável, prazo de retenção e canal de contato adequados.
