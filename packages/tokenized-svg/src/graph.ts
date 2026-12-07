import { CompileError } from './diagnostics.js';
import { limits } from './limits.js';
import { referencesFrom, walk, type Element } from './xml.js';

export function stableHash(value: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

export function validateGraph(root: Element) {
  const identifiers = new Map<string, Element>();
  const elements: Element[] = [];
  let filterPrimitives = 0;
  walk(root, element => {
    elements.push(element);
    const id = element.attrs.id;
    if (id) {
      if (identifiers.has(id)) {
        throw new CompileError('duplicate_id', 'Duplicate SVG ID "' + id + '".',
          { objectId: id, element: element.tag, location: element.location });
      }
      identifiers.set(id, element);
    }
    if (element.tag !== 'filter') return;
    let graphPrimitives = 0;
    walk(element, child => { if (/^fe[A-Z]/u.test(child.tag)) graphPrimitives++; });
    filterPrimitives += graphPrimitives;
    if (graphPrimitives > limits.filterPrimitivesPerGraph || filterPrimitives > limits.filterPrimitives) {
      throw failure('resource_limit', 'SVG exceeds its filter primitive budget.', element);
    }
  });

  // Use iterative DFS because a reference chain can be much deeper than the source XML.
  const active = new Set<Element>();
  const expanded = new Map<Element, { cost: number; height: number }>();
  const edges = (element: Element) => {
    const children = element.children.filter((child): child is Element => typeof child !== 'string');
    for (const id of referencesFrom(element)) {
      const target = identifiers.get(id);
      if (target) children.push(target);
    }
    return children;
  };
  for (const element of elements) {
    if (expanded.has(element)) continue;
    active.add(element);
    const stack = [{ element, edges: edges(element), next: 0, cost: 1, height: 1 }];
    while (stack.length) {
      const frame = stack.at(-1)!;
      const child = frame.edges[frame.next];
      if (!child) {
        active.delete(frame.element);
        expanded.set(frame.element, { cost: frame.cost, height: frame.height });
        stack.pop();
        continue;
      }
      const known = expanded.get(child);
      if (known) {
        frame.cost += known.cost;
        frame.height = Math.max(frame.height, 1 + known.height);
        if (frame.cost > limits.expandedReferences) {
          throw failure('resource_limit', 'SVG exceeds its expanded reference budget.', frame.element);
        }
        if (stack.length - 1 + frame.height > limits.referenceDepth) {
          throw failure('resource_limit', 'SVG exceeds its reference depth budget.', child);
        }
        frame.next++;
        continue;
      }
      if (active.has(child)) throw failure('reference_cycle', 'Cyclic local SVG reference.', child);
      if (stack.length >= limits.referenceDepth) {
        throw failure('resource_limit', 'SVG exceeds its reference depth budget.', child);
      }
      active.add(child);
      stack.push({ element: child, edges: edges(child), next: 0, cost: 1, height: 1 });
    }
  }
}

function failure(code: 'reference_cycle' | 'resource_limit', message: string, element: Element) {
  const objectId = element.attrs.id;
  return new CompileError(code, message, { location: element.location, element: element.tag, objectId });
}
