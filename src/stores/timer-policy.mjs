export function resolveSelectedMinutes({ active, availablePresets, planMinutes, selectedMinutes }) {
  if (active) return planMinutes
  return availablePresets.includes(selectedMinutes) ? selectedMinutes : 60
}
