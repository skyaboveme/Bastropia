import { fileURLToPath } from 'node:url';

/** Group a guide's hast into a lead card and checkable sections. */

function textOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  if (node.type === 'element') return (node.children || []).map(textOf).join('');
  return '';
}

function slugify(text) {
  const slug = text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'section';
}

function element(tagName, properties, children) {
  return { type: 'element', tagName, properties, children };
}

function checkInput(id) {
  return element('input', { type: 'checkbox', className: ['guide-check'], dataGuideStep: id }, []);
}

function withTasks(nodes, sectionId) {
  let count = 0;
  return nodes.map((node) => {
    if (node.type !== 'element' || (node.tagName !== 'ul' && node.tagName !== 'ol')) return node;
    const items = (node.children || []).map((child) => {
      if (child.type !== 'element' || child.tagName !== 'li') return child;
      count += 1;
      const id = `${sectionId}-task-${count}`;
      return element('li', { className: ['guide-task'] }, [
        element('label', { className: ['guide-task-label'] }, [
          checkInput(id),
          element('span', {}, child.children || []),
        ]),
      ]);
    });
    return element(node.tagName, { className: ['guide-tasks'] }, items);
  });
}

export function groupGuideChildren(children) {
  const lead = [];
  const sections = [];
  let current = null;
  for (const node of children) {
    if (node.type === 'element' && node.tagName === 'h2') {
      current = [node];
      sections.push(current);
    } else if (current) {
      current.push(node);
    } else if (node.type !== 'text' || String(node.value || '').trim()) {
      lead.push(node);
    }
  }
  if (!sections.length) return children;

  const out = [];
  if (lead.length) out.push(element('div', { className: ['guide-lead'] }, lead));
  const used = new Set();
  for (const nodes of sections) {
    const original = nodes[0];
    const title = textOf(original).trim();
    let id = String(original.properties?.id || '') || slugify(title);
    if (used.has(id)) {
      let n = 2;
      while (used.has(`${id}-${n}`)) n += 1;
      id = `${id}-${n}`;
    }
    used.add(id);
    const heading = {
      ...original,
      properties: { ...(original.properties || {}), id },
    };
    const bar = element('div', { className: ['guide-section-bar'] }, [
      element('label', { className: ['guide-step'] }, [
        checkInput(id),
        element('span', { className: ['sr'] }, [{ type: 'text', value: `Mark “${title}” done` }]),
      ]),
      heading,
    ]);
    out.push(
      element('section', { className: ['guide-section'], dataGuideSection: id }, [
        bar,
        ...withTasks(nodes.slice(1), id),
      ]),
    );
  }
  return out;
}

/** Sätteri hast plugin. Other collections are left alone. */
export function guideSectionPlugin(ctx) {
  const path = ctx?.fileURL ? fileURLToPath(ctx.fileURL).replaceAll('\\', '/') : '';
  if (!path.includes('/content/guides/')) return false;
  return {
    name: 'guide-sections',
    after(root, ctx) {
      const next = groupGuideChildren(root.children || []);
      if (next !== root.children) ctx.setProperty(root, 'children', next);
    },
  };
}
