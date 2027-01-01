// Reads the lines, colours and rules of the page in the document, so that the 3D page can look the same.

/** Splits an element's text into the lines the browser made of it. All positions are relative to the element. */
export function measureSheet(sheet) {
  const frame = sheet.getBoundingClientRect(), scale = sheet.offsetWidth / frame.width || 1;
  const pen = document.createElement('canvas').getContext('2d');
  const lines = [], rules = [], range = document.createRange();
  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, text = node.data;
    if (!text.trim() || node.parentElement.closest('[data-skip-sheet]')) continue;
    const style = getComputedStyle(node.parentElement);
    const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    pen.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText('x');
    for (const { 0: word, index } of text.matchAll(/\S+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const x = (rect.left - frame.left) * scale, y = (rect.top - frame.top) * scale + (rect.height * scale - up - down) / 2 + up;
      const last = lines.at(-1);
      if (last && last.node === node && Math.abs(last.y - y) < 2) last.text += ` ${word}`;
      else lines.push({ node, text: word, x, y, font, color: style.color, spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing });
    }
  }
  for (const row of sheet.querySelectorAll('tr')) {
    const rect = row.getBoundingClientRect(), style = getComputedStyle(row);
    rules.push({ x: (rect.left - frame.left) * scale, y: (rect.bottom - frame.top) * scale - 1, width: rect.width * scale, height: 1, color: style.borderBottomColor });
  }
  return { width: sheet.offsetWidth, height: sheet.offsetHeight, lines, rules };
}
