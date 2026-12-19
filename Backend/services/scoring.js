export const CRITERIA = ["design", "execution", "impact"];
const WEIGHTS = { design: 45, execution: 20, impact: 35 };

export const validScore = value => Number.isInteger(value) && value >= 0 && value <= 100;

// Each stored criterion is the sum of three submitted scores; an appeal is
// encoded in the same units. The weighted numerator is in thirds of a cent.
export function scoreNumerator(sums) {
  return CRITERIA.reduce((total, criterion) => total + sums[criterion] * WEIGHTS[criterion], 0);
}

export function scoreDisplay(numerator, denominator) {
  const cents = Math.floor((2 * numerator + denominator) / (2 * denominator));
  return String(Math.floor(cents / 100)) + "." + String(cents % 100).padStart(2, "0");
}

export function rankTeams(teams) {
  return teams.map(row => ({ ...row, numerator: scoreNumerator(row.sums) }))
    .sort((a, b) => b.numerator - a.numerator || b.sums.execution - a.sums.execution || a.sequence - b.sequence)
    .map(({ numerator, ...row }, index) => ({ ...row, rank: index + 1, score: scoreDisplay(numerator, 3) }));
}

export function displayAverages(sums) {
  return Object.fromEntries(CRITERIA.map(criterion => [criterion, scoreDisplay(sums[criterion] * 100, 3)]));
}
