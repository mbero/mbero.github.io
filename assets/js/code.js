/*
 * Colours the code blocks of a note and marks each block with the name of its language.
 * Only the markup inside a block changes, never its text, so copied code stays correct.
 * Without the Prism library, or for a language that it does not know, a block stays plain.
 */
(function () {
  'use strict';

  var DIAGRAM = 'mermaid';
  var LANGUAGE = /(?:^|\s)language-(\S+)/;
  /* Box characters, +--+, a branch of an ASCII or Maven tree (|--, `--, +-, \-) or a row between two bars. */
  var DRAWING = /[\u2500-\u25FF]|\+--|--\+|^(?:\[INFO\] )?[\s|]*[|`+\\]-[- ]|^[ \t]*\|.*\|[ \t]*$/m;
  var ALIASES = { zsh: 'bash', console: 'bash' };
  var NAMES = {
    java: 'Java', sql: 'SQL', bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh', yaml: 'YAML', yml: 'YAML',
    json: 'JSON', xml: 'XML', html: 'HTML', http: 'HTTP', dockerfile: 'Dockerfile', docker: 'Dockerfile',
    protobuf: 'Protobuf', promql: 'PromQL', properties: 'Properties', hcl: 'HCL', groovy: 'Groovy',
    javascript: 'JavaScript', js: 'JavaScript', markdown: 'Markdown', md: 'Markdown', ini: 'INI',
    caddyfile: 'Caddyfile', text: '', txt: '', plaintext: ''
  };

  function own(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined;
  }

  /* Prism does not separate a declaration from a call, nor Javadoc from a comment; the IDE colours differ. */
  function refineJava(prism) {
    var java = prism.languages.java;
    if (!java || java['function-declaration']) return;
    prism.languages.insertBefore('java', 'comment', {
      'doc-comment': { pattern: /\/\*\*(?!\/)[\s\S]*?\*\//, greedy: true }
    });
    prism.languages.insertBefore('java', 'generics', {
      'function-declaration': [
        {
          pattern: /(\b(?:void|boolean|byte|char|short|int|long|float|double|[A-Z]\w*)(?:<[^;(){}]*>)?(?:\[\])*\s+)[a-z_$][\w$]*(?=\s*\()/,
          lookbehind: true
        },
        { pattern: /(\b(?:public|protected|private)\s+)[A-Z]\w*(?=\s*\()/, lookbehind: true }
      ]
    });
  }

  /* Prism counts words such as NOT and IN as operators; the IDE shows them as keywords. */
  function refineSql(prism) {
    var sql = prism.languages.sql;
    if (!sql || sql['word-operator']) return;
    prism.languages.insertBefore('sql', 'operator', {
      'word-operator': { pattern: /\b(?:AND|BETWEEN|ILIKE|IN|IS|LIKE|NOT|OR|XOR)\b/i, alias: 'keyword' }
    });
  }

  function grammarOf(prism, language) {
    var grammar = own(prism.languages, own(ALIASES, language) || language);
    return grammar && typeof grammar === 'object' ? grammar : null;
  }

  function colour(code, language) {
    var prism = window.Prism;
    if (!prism) return;
    try {
      refineJava(prism);
      refineSql(prism);
      var grammar = grammarOf(prism, language);
      if (grammar) code.innerHTML = prism.highlight(code.textContent, grammar, language); // Prism escapes the text
    } catch (error) {
      console.warn('A code block stays plain:', error);
    }
  }

  function render(container) {
    container.querySelectorAll('pre > code').forEach(function (code) {
      var match = LANGUAGE.exec(code.className);
      var typed = match ? match[1] : '';
      var language = typed.toLowerCase();
      if (language === DIAGRAM) return;
      var name = own(NAMES, language);
      if (name === undefined) name = typed;
      if (name) code.parentNode.setAttribute('data-language', name);
      /* A wrapped line would destroy a tree or a box made of characters. */
      else if (DRAWING.test(code.textContent)) code.parentNode.classList.add('is-drawing');
      if (language) colour(code, language);
    });
  }

  window.MbsCode = { render: render };
})();
