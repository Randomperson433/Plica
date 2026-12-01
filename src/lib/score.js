// Scores run from 0 to 1. Colors go from red (0) through amber to green (1).
export const pctColor = p => `hsl(${Math.round(Math.max(0, Math.min(1, p)) * 120)}, 62%, 36%)`
export const pctText = p => `${Math.round(p * 100)}%`
