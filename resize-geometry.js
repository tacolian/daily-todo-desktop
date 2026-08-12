function calculateResizeBounds(edge, initial, start, current, minimum) {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  let { x, y, width, height } = initial;
  if (edge.includes('e')) width = Math.max(minimum.width, initial.width + dx);
  if (edge.includes('s')) height = Math.max(minimum.height, initial.height + dy);
  if (edge.includes('w')) {
    width = Math.max(minimum.width, initial.width - dx);
    x = initial.x + initial.width - width;
  }
  if (edge.includes('n')) {
    height = Math.max(minimum.height, initial.height - dy);
    y = initial.y + initial.height - height;
  }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}
module.exports = { calculateResizeBounds };
