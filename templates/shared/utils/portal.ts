const ROOT_ID = 'crucible-portal-root';

/**
 * Shared mount point for overlays (dialogs, drawers, toasts). Rendering them as children of
 * `<body>` keeps them out of ancestors that clip or create stacking contexts
 * (`overflow: hidden`, `transform`, `z-index`).
 */
export function getPortalRoot(doc: Document = document): HTMLElement {
  let root = doc.getElementById(ROOT_ID);
  if (!root) {
    root = doc.createElement('div');
    root.id = ROOT_ID;
    doc.body.appendChild(root);
  }
  return root;
}

/** Moves `element` into the portal root; the returned function puts it back. */
export function mountInPortal(element: HTMLElement): () => void {
  const parent = element.parentNode;
  const next = element.nextSibling;
  getPortalRoot(element.ownerDocument).appendChild(element);
  return () => {
    if (parent) parent.insertBefore(element, next);
    else element.remove();
  };
}
