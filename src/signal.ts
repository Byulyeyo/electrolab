// Cycle is in periods from the trigger. Both the trace and the cursor sample this function.
export function signal(index: number, cycle: number, duty: number) {
  const phase = cycle - Math.floor(cycle);
  switch (index) {
    case 0:
      return Math.sin(phase * Math.PI * 2) * 2;
    case 1:
      return phase < 0.5 ? 2 : -2;
    case 2:
      return 2 - 8 * Math.abs(phase - 0.5);
    default:
      return phase < duty / 100 ? 3.3 : 0;
  }
}
