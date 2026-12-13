/** A paragraph is a subhead only when its only non-whitespace child is one <strong>. */

function meaningfulChildren(node) {
  return (node.children || []).filter((child) => {
    if (child.type !== 'text') return true;
    return String(child.value || '').trim().length > 0;
  });
}

export function isStorySubhead(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'p') return false;
  const children = meaningfulChildren(node);
  if (children.length !== 1) return false;
  const only = children[0];
  return only.type === 'element' && only.tagName === 'strong';
}

function withSubheadClass(node) {
  const properties = { ...(node.properties || {}) };
  const current = properties.className;
  const classes = Array.isArray(current) ? current.slice() : current ? [current] : [];
  if (classes.includes('story-subhead')) return node;
  classes.push('story-subhead');
  return { ...node, properties: { ...properties, className: classes } };
}

export function markStorySubheads(nodes) {
  let changed = false;
  const next = (nodes || []).map((node) => {
    if (!node || node.type !== 'element') return node;
    const nested = markStorySubheads(node.children || []);
    let current = nested.changed ? { ...node, children: nested.nodes } : node;
    if (nested.changed) changed = true;
    if (isStorySubhead(current)) {
      current = withSubheadClass(current);
      changed = true;
    }
    return current;
  });
  return { nodes: next, changed };
}

/** Sätteri hast plugin. Runs for news markdown and MDX. */
export function storySubheadPlugin() {
  return {
    name: 'story-subhead',
    after(root, ctx) {
      const next = markStorySubheads(root.children || []);
      if (next.changed) ctx.setProperty(root, 'children', next.nodes);
    },
  };
}
