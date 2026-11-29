/**
 * Line-oriented diff for branch compare (no external deps).
 */

export function computeLineDiff(leftText, rightText) {
  const left = (leftText ?? '').split('\n');
  const right = (rightText ?? '').split('\n');
  const rows = [];
  let li = 0;
  let ri = 0;

  while (li < left.length || ri < right.length) {
    const lLine = left[li];
    const rLine = right[ri];

    if (li >= left.length) {
      rows.push({ type: 'add', leftLine: null, rightLine: rLine, leftNum: null, rightNum: ri + 1 });
      ri += 1;
      continue;
    }
    if (ri >= right.length) {
      rows.push({ type: 'remove', leftLine: lLine, rightLine: null, leftNum: li + 1, rightNum: null });
      li += 1;
      continue;
    }
    if (lLine === rLine) {
      rows.push({ type: 'same', leftLine: lLine, rightLine: rLine, leftNum: li + 1, rightNum: ri + 1 });
      li += 1;
      ri += 1;
      continue;
    }

    const nextInRight = right.indexOf(lLine, ri + 1);
    const nextInLeft = left.indexOf(rLine, li + 1);

    if (nextInRight !== -1 && (nextInLeft === -1 || nextInRight - ri <= nextInLeft - li)) {
      rows.push({ type: 'add', leftLine: null, rightLine: rLine, leftNum: null, rightNum: ri + 1 });
      ri += 1;
    } else if (nextInLeft !== -1) {
      rows.push({ type: 'remove', leftLine: lLine, rightLine: null, leftNum: li + 1, rightNum: null });
      li += 1;
    } else {
      rows.push({ type: 'change', leftLine: lLine, rightLine: rLine, leftNum: li + 1, rightNum: ri + 1 });
      li += 1;
      ri += 1;
    }
  }

  const stats = rows.reduce(
    (acc, r) => {
      if (r.type === 'add') acc.added += 1;
      else if (r.type === 'remove') acc.removed += 1;
      else if (r.type === 'change') acc.changed += 1;
      return acc;
    },
    { added: 0, removed: 0, changed: 0, same: 0 },
  );
  stats.same = rows.filter((r) => r.type === 'same').length;

  return { rows, stats };
}

export function listChangedFileKeys(filesData, branchA, branchB, fileKeys) {
  const a = filesData[branchA] || {};
  const b = filesData[branchB] || {};
  return fileKeys.filter((key) => (a[key] || '') !== (b[key] || ''));
}
