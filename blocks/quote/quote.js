import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const [quoteWrapper] = block.children;
  if (!quoteWrapper) return;

  const cell = quoteWrapper.firstElementChild;
  const blockquote = document.createElement('blockquote');

  if (cell) {
    // A lone paragraph is unwrapped so the markup matches the previous plain-text output
    const [onlyChild] = cell.children;
    const content = cell.children.length === 1 && onlyChild.tagName === 'P' ? onlyChild : cell;
    moveInstrumentation(cell, blockquote);
    if (content !== cell) moveInstrumentation(content, blockquote);
    blockquote.append(...content.childNodes);
  }

  quoteWrapper.replaceChildren(blockquote);
}
