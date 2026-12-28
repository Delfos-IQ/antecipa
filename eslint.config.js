// eslint.config.js
// Linter mínimo, pensado sobretudo como rede de segurança automática —
// não como estilo imposto. As regras de segurança (no-eval, no-new-func,
// no-script-url, no-unsanitized/method) tornam impossível que um futuro
// document.write/insertAdjacentHTML sem sanear passe despercebido num PR.
//
// Sobre no-unsanitized/property (innerHTML): NÃO está ativada. O plugin só
// reconhece como seguro o padrão "template tag" (ex.: safeHTML`...${x}...`),
// mas Antecipa usa escaping por valor — escapeHtml(x) chamado em cada
// interpolação dentro de um template string normal (ver
// ui/utils/escape-html.js, usado em mais de 150 pontos). São padrões
// diferentes mas igualmente válidos; ativar a regra geraria só ruído
// permanente em código já seguro, sem detetar nada de novo. Qualquer novo
// innerHTML deve continuar a seguir essa mesma convenção (escapeHtml em
// cada valor interpolado), revista à mão — é o que já garantiu zero
// falhas de XSS na auditoria de 28/12/2026.
//
// Vendor (app/vendor/) e node_modules nunca são lidos.
import js from "@eslint/js";
import globals from "globals";
import noUnsanitized from "eslint-plugin-no-unsanitized";

export default [
  {
    ignores: ["app/vendor/**", "node_modules/**", "Claude outputs/**"],
  },
  js.configs.recommended,
  {
    files: ["app/**/*.js", "assets/**/*.js"],
    plugins: { "no-unsanitized": noUnsanitized },
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.browser },
    },
    rules: {
      // Segurança — o que importa de verdade aqui.
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "no-unsanitized/method": "error",

      // Erros reais mais comuns, sem impor estilo.
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      "no-undef": "error",
      eqeqeq: ["error", "smart"],
    },
  },
  {
    files: ["scripts/**/*.mjs", "app/tests/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      eqeqeq: ["error", "smart"],
    },
  },
];
