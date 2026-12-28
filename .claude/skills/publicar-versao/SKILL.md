---
name: publicar-versao
description: Lançar uma versão nova do Aurora Vault (site e APK) — mudar o número, testar, abrir o PR, acompanhar o CI e o emulador, juntar ao main, confirmar o APK e avisar o dono. Usar quando o trabalho pedido está pronto a publicar ou quando o dono pede o APK.
---

# Publicar uma versão

`R=repos/CipherVault-PT/CipherVault`. Usar `gh api` (REST); `gh pr`/`gh release` falham nas sessões na nuvem.

## 1. Preparar
1. `npm run versao 13.X` (muda a versão em todo o lado e gera o `app.js`). Só notas ou testes? Não mudar a versão: não sai APK.
2. Atualizar `docs/ESTADO.md`; se algo correu mal, `docs/LICOES.md`; se a app Android mudou, a tabela do `README.md`.
3. Verificar, em segundo plano e em paralelo: `npm run check`, `npm test > registo 2>&1`, `npm run java` (se mexeu em Java).
   Confirmar no registo quantos passaram **e** que nenhum falhou.
4. Mudou o aspeto? `npm run capturas -- <ecrãs>` no telemóvel e com `--pc`, `--claro` e `--apk`, e abrir `test-results/capturas/todas.png`.
   Passar a lista «Antes de dizer está pronto» de `docs/GOSTOS.md`.
5. Reler o diff: segredos, nomes verdadeiros, emails? O repositório é público.

## 2. PR
1. Commit `v13.X — o que muda para quem usa` no ramo da sessão e push. Um só push: cada um cancela o CI em curso.
2. `gh api -X POST $R/pulls -f title=… -f head=… -f base=main -F body=@corpo.md`
   Corpo: o que muda para quem usa, causas dos erros corrigidos, o que foi testado e o que não foi.
3. Subscrever o PR e/ou agendar uma verificação. Tempos normais: testes ~16 min, APK + emulador 20–35 min.

## 3. CI
- Estado: `gh api $R/commits/<sha>/check-runs --jq '.check_runs[]|"\(.name) \(.status) \(.conclusion)"'`
- Registo de um job (id do check-run): `gh api $R/actions/jobs/<id>/logs > /tmp/ci.log`, e depois só
  `grep -aE '✘|Falharam:|##\[error\]| passed| failed' /tmp/ci.log | grep -v AVSHOT | cut -c1-200`
- Capturas do emulador (no registo, em base64):
  `grep -aoE 'AVSHOT [^ ]+ [A-Za-z0-9+/=]+' /tmp/ci.log | while read -r _ n b; do echo "$b" | base64 -d > "/tmp/$n.img"; done`
- Emulador perdido (não uma verificação falhada): repetir **uma** vez com `gh api -X POST $R/actions/runs/<run>/rerun-failed-jobs`.

## 4. Juntar e confirmar
1. Tudo verde: `gh api -X PUT $R/pulls/<n>/merge -f merge_method=squash -f sha=<sha completo>`
2. Alinhar o ramo da sessão: `git fetch origin main && git reset --hard origin/main && git push -f origin <ramo da sessão>`
   (só o ramo da própria sessão, e só depois de o PR estar junto).
3. O `main` volta a compilar e a testar (~30 min) antes de publicar. Confirmar:
   `gh api $R/releases/latest --jq '.tag_name, .assets[].browser_download_url'`

## 5. Avisar o dono
Curto e em português de Portugal: ligação do APK, o que muda no uso, **o que ele deve experimentar** e o que não deu para testar aqui.
Lembrar: instalar por cima da versão anterior (os dados ficam); a app também avisa sozinha quando há versão nova.
