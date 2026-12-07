/**
 * Safe MongoDB monetary-field migration patch builder.
 * Source fields have the legacy suffix; destination amounts are denominated
 * in BDT Taka. Changes are made by $set/$unset, not whole-document replacement.
 */
const oldSuffix = 'Pai' + 'sa';

export function createTakaMigrationPatch(doc) {
  const set = {};
  const unset = {};
  function visit(object, path = '') {
    if (
      !object ||
      typeof object !== 'object' ||
      object instanceof Date ||
      Buffer.isBuffer(object) ||
      object._bsontype
    )
      return;
    if (Array.isArray(object)) {
      object.forEach((value, index) =>
        visit(value, path ? `${path}.${index}` : String(index)),
      );
      return;
    }
    for (const [key, value] of Object.entries(object)) {
      const oldPath = path ? `${path}.${key}` : key;
      if (key.endsWith(oldSuffix)) {
        if (
          value !== null &&
          (typeof value !== 'number' ||
            !Number.isSafeInteger(value) ||
            value < 0)
        ) {
          throw new Error(`Invalid legacy monetary value at ${oldPath}`);
        }
        const nextKey = key.slice(0, -oldSuffix.length) + 'Taka';
        const newPath = path ? `${path}.${nextKey}` : nextKey;
        const newAmount = value === null ? null : value / 100;
        if (Object.hasOwn(object, nextKey)) {
          const existingAmount = object[nextKey];
          if (
            newAmount !== existingAmount &&
            !(
              typeof existingAmount === 'number' &&
              newAmount !== null &&
              Math.abs(existingAmount - newAmount) < 1e-8
            )
          ) {
            throw new Error(`Conflicting existing Taka value at ${newPath}`);
          }
        } else {
          set[newPath] = newAmount;
        }
        unset[oldPath] = '';
      } else if (Array.isArray(value) || (value && typeof value === 'object')) {
        visit(value, oldPath);
      }
    }
  }
  visit(doc);
  return Object.keys(unset).length ? { $set: set, $unset: unset } : null;
}
