/**
 * Script injecté dans la WebView de l'éditeur (TipTap).
 *
 * - Signale à l'app quand une image du texte est touchée (message
 *   `mesnotes:image-tap`, avec son chemin et sa largeur affichée).
 * - Expose `window.__mesnotes(cmd)` pour agir sur une image précise, repérée
 *   par son chemin : taille, déplacement, suppression, remplacement (recadrage).
 *
 * TipTap attache son instance à l'élément racine (`.ProseMirror`.editor) : les
 * commandes passent par elle, donc l'historique (annuler) et la sauvegarde
 * automatique fonctionnent comme pour une modification au clavier.
 */

export type ImageCommand =
  | { action: 'width'; src: string; percent: number | null }
  | { action: 'move'; src: string; direction: -1 | 1 }
  | { action: 'delete'; src: string }
  | { action: 'replace'; src: string; newSrc: string };

export const IMAGE_TAP_MESSAGE = 'mesnotes:image-tap';

export const EDITOR_IMAGE_SCRIPT = `
(function () {
  if (window.__mesnotesInstalled) return;
  window.__mesnotesInstalled = true;

  function editor() {
    var root = document.querySelector('.ProseMirror');
    return root && root.editor;
  }

  function findImage(ed, src) {
    var found = null;
    ed.state.doc.descendants(function (node, pos) {
      if (found !== null) return false;
      if (node.type.name === 'image' && node.attrs.src === src) {
        found = { node: node, pos: pos };
        return false;
      }
    });
    return found;
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    var img = target && target.closest ? target.closest('.ProseMirror img') : null;
    if (!img) return;
    var root = document.querySelector('.ProseMirror');
    // Toucher une image ouvre le menu de l'image, pas le clavier.
    setTimeout(function () { if (root) root.blur(); }, 0);
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: '${IMAGE_TAP_MESSAGE}',
      payload: {
        src: img.getAttribute('src'),
        width: img.getBoundingClientRect().width,
        containerWidth: root ? root.clientWidth : 0
      }
    }));
  }, true);

  window.__mesnotes = function (cmd) {
    var ed = editor();
    if (!ed) return;
    var hit = findImage(ed, cmd.src);
    if (!hit) return;
    var state = ed.state;
    var tr = state.tr;

    if (cmd.action === 'width') {
      var root = document.querySelector('.ProseMirror');
      var style = root ? getComputedStyle(root) : null;
      var inner = root
        ? root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        : 0;
      var width = cmd.percent && inner ? Math.round(inner * cmd.percent / 100) : null;
      tr.setNodeMarkup(hit.pos, undefined, Object.assign({}, hit.node.attrs, { width: width, height: null }));
    } else if (cmd.action === 'replace') {
      tr.setNodeMarkup(hit.pos, undefined, Object.assign({}, hit.node.attrs, { src: cmd.newSrc }));
    } else if (cmd.action === 'delete') {
      tr.delete(hit.pos, hit.pos + hit.node.nodeSize);
    } else if (cmd.action === 'move') {
      // Déplace l'image d'un bloc vers le haut ou le bas (images au premier niveau).
      var $pos = state.doc.resolve(hit.pos);
      if ($pos.depth !== 0) return;
      var index = $pos.index(0);
      var size = hit.node.nodeSize;
      if (cmd.direction < 0) {
        if (index === 0) return;
        var before = state.doc.child(index - 1);
        tr.delete(hit.pos, hit.pos + size);
        tr.insert(hit.pos - before.nodeSize, hit.node);
      } else {
        if (index >= state.doc.childCount - 1) return;
        var after = state.doc.child(index + 1);
        tr.delete(hit.pos, hit.pos + size);
        tr.insert(hit.pos + after.nodeSize, hit.node);
      }
    }
    ed.view.dispatch(tr.scrollIntoView());
    ed.view.dom.blur();
  };
})();
true;
`;

/** Code à passer à `injectJavaScript` pour exécuter une commande. */
export function imageCommandScript(cmd: ImageCommand): string {
  return `window.__mesnotes && window.__mesnotes(${JSON.stringify(cmd)}); true;`;
}
