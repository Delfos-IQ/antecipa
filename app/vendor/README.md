# Dependências vendorizadas (autoalojadas)

Nenhum código de terceiros é carregado de CDN. Os ficheiros abaixo são
cópias byte a byte dos tarballs oficiais do registo npm, cuja integridade
sha512 foi verificada contra a publicada pelo registo antes de copiar:

| Pacote | Versão | Integridade sha512 do tarball (npm) |
|---|---|---|
| pdfjs-dist | 6.5.438 | `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==` |
| jspdf | 4.2.1 | `sha512-YyAXyvnmjTbR4bHQRLzex3CuINCDlQnBqoSYyjJwTP2x9jDLuKDzy7aKUl0hgx3uhcl7xzg32agn5vlie6HIlQ==` |

Ficheiros servidos (só os necessários em runtime):

- `pdfjs-6.5.438/pdf.min.mjs` + `pdf.worker.min.mjs` (build *legacy*, por
  compatibilidade com browsers mais antigos) + `standard_fonts/`
  (fontes padrão para PDFs sem fontes incorporadas) + `LICENSE`.
  CMaps (codificações CJK) e WASM (JBIG2/OpenJPEG/QuickJS) não são
  servidos: os documentos alvo são talões/recibos portugueses com texto
  vetorial, e o scripting do PDF está desativado na abertura.
- `jspdf-4.2.1/jspdf.umd.min.js (build autocontido; o build ES tem imports externos)` + `LICENSE` (carregado de forma preguiçosa
  ao exportar, ver `app/export/pdf-export.js`).

`SHA256SUMS` tem o sha256 de cada ficheiro servido; a CI verifica-o com
`node scripts/verificar.mjs`. As versões também estão declaradas com
versão exata em `package.json`/`package-lock.json` para o Dependabot e
auditorias automáticas as verem.

## Atualizar uma dependência

1. Descarregar o tarball da nova versão do registo npm oficial e verificar
   a integridade sha512 publicada pelo registo.
2. Copiar só os ficheiros de runtime para `app/vendor/<pacote>-<versão>/`,
   incluindo licenças; apagar a pasta da versão anterior.
3. Atualizar as referências de caminho (`app/parsers/pdf-text.js`,
   `app/export/pdf-export.js`, precache em `app/sw.js`), `package.json`,
   o lockfile e este README.
4. Regenerar `SHA256SUMS` e correr `npm run check` + `npm test`.
5. Testar com documentos sintéticos (extração, pré-visualização e
   exportação) e subir a versão da app/`CACHE_NAME`.
