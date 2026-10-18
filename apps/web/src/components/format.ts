export const formatNumber = (n: number, unit?: string) => `${n.toLocaleString()}${unit ? ` ${unit}` : ""}`
