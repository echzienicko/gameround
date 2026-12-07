export function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function teamNames(ids, playerById) {
  return ids.map((id) => playerById.get(id)?.name ?? 'Unknown').join(' + ');
}
