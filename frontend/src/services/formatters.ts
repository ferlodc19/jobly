export function formatCurrencyMXN(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-MX')}`;
}

export function formatSalaryRangeMXN(min: number | null, max: number | null): string {
  if (min === null) return max === null ? 'Sueldo no especificado' : `Hasta ${formatCurrencyMXN(max)}`;
  if (max === null) return `Desde ${formatCurrencyMXN(min)}`;
  return `${formatCurrencyMXN(min)} - ${formatCurrencyMXN(max)}`;
}

export function formatCompactCount(count: number): string {
  if (count >= 1000) {
    const thousands = (count / 1000).toFixed(1).replace(/\.0$/, '');
    return `${thousands} mil`;
  }
  return count.toLocaleString('es-MX');
}
