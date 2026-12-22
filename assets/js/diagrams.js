/*
 * Draws the Mermaid code blocks of a note as diagrams.
 * The library is large, so the page loads it only for a note that contains a diagram.
 * The source stays on the page until its diagram is ready, and for good when it cannot be drawn.
 */
(function () {
  'use strict';

  var LIBRARY = 'assets/vendor/mermaid/mermaid-13.0.0.min.js';
  var SOURCE = 'pre > code.language-mermaid';
  var SOURCE_HTML = /<pre><code class="language-mermaid">[\s\S]*?<\/code><\/pre>/g;
  var FONT_TIMEOUT_MS = 3000;

  var library = null;
  var drawn = 0;

  function cssValue(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function configure(mermaid) {
    var text = cssValue('--color-text');
    var panel = cssValue('--color-panel');
    var background = cssValue('--color-bg');
    var muted = cssValue('--color-muted');
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: 'base',
      fontFamily: cssValue('--font-sans'),
      themeVariables: {
        fontFamily: cssValue('--font-sans'),
        background: background,
        primaryColor: panel,
        primaryTextColor: text,
        primaryBorderColor: muted,
        secondaryColor: cssValue('--color-hover'),
        tertiaryColor: background,
        lineColor: text,
        textColor: text,
        noteBkgColor: background,
        noteTextColor: text,
        noteBorderColor: muted,
        edgeLabelBackground: background
      }
    });
    return mermaid;
  }

  /* A failed download is forgotten, so the next note with a diagram tries again. */
  function loadLibrary() {
    if (!library) {
      library = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = LIBRARY;
        script.onload = function () { resolve(window.mermaid); };
        script.onerror = function () {
          script.remove();
          reject(new Error('Cannot load ' + LIBRARY));
        };
        document.head.appendChild(script);
      }).then(configure).catch(function (error) {
        library = null;
        throw error;
      });
    }
    return library;
  }

  /* Mermaid sizes each box from its text; a font that arrives later would cut the labels. */
  function fontReady() {
    var timeout = new Promise(function (resolve) { setTimeout(resolve, FONT_TIMEOUT_MS); });
    var font = document.fonts.load('16px ' + cssValue('--font-sans')).catch(function () { /* fallback font */ });
    return Promise.race([font, timeout]);
  }

  function kindOf(source) {
    if (/^\s*sequenceDiagram\b/m.test(source)) return 'Sequence diagram';
    if (/^\s*(flowchart|graph)\b/m.test(source)) return 'Flowchart';
    return 'Diagram';
  }

  /* The title and the description of the author win; without them the source is the text alternative. */
  function describe(figure, svg, source, id) {
    svg.setAttribute('role', 'img');
    if (!svg.hasAttribute('aria-labelledby')) svg.setAttribute('aria-label', kindOf(source));
    if (!svg.hasAttribute('aria-describedby')) {
      var text = document.createElement('div');
      text.id = id + '-source';
      text.className = 'diagram__source';
      text.hidden = true;
      text.textContent = source;
      figure.appendChild(text);
      svg.setAttribute('aria-describedby', text.id);
    }
  }

  function toFigure(markup, source, id) {
    var figure = document.createElement('figure');
    figure.className = 'diagram';
    figure.innerHTML = markup; // Mermaid 13 has no sanitizer: it builds safe markup itself; check this on an update
    var svg = figure.querySelector('svg');
    figure.style.setProperty('--diagram-width', svg.style.maxWidth || '100%');
    describe(figure, svg, source, id);
    return figure;
  }

  /* The reader can open another note while a diagram is drawn; its block has then left the page. */
  async function draw(mermaid, code) {
    var block = code.parentNode;
    if (!block.isConnected) return;
    var id = 'diagram-' + (++drawn);
    try {
      var result = await mermaid.render(id, code.textContent);
      if (block.isConnected) block.replaceWith(toFigure(result.svg, code.textContent, id));
    } catch (error) {
      console.warn('A diagram stays as text:', error);
    }
  }

  async function render(container) {
    var codes = Array.from(container.querySelectorAll(SOURCE));
    if (!codes.length) return;
    try {
      var mermaid = (await Promise.all([loadLibrary(), fontReady()]))[0];
      for (var code of codes) await draw(mermaid, code);
    } catch (error) {
      console.warn('The diagrams stay as text:', error);
    }
  }

  /* The HTML of a note without the source of its diagrams, for the reading time. */
  function withoutSource(html) {
    return html.replace(SOURCE_HTML, ' ');
  }

  window.MbsDiagrams = { render: render, withoutSource: withoutSource };
})();
