const shapes: Record<string, string> = {
  P: "M12 32Q18 27 18 20A8 8 0 1 1 26 20Q26 27 32 32Z",
  R: "M12 32L15 18 10 14V6H16V10H20V6H24V10H28V6H34V14L29 18 32 32Z",
  N: "M10 32Q12 25 19 18L10 22 6 16 17 8 17 3 24 8Q36 11 33 32Z",
  B: "M12 32L19 23Q8 16 22 4Q36 16 25 23L32 32Z",
  Q: "M12 32L8 12 17 19 22 5 27 19 36 12 32 32Z",
  K: "M13 32L16 23Q4 9 22 14Q40 9 28 23L31 32Z",
};
export function piece(k: string, side: number, color?: string) {
  const fill = color ?? (side ? "#242423" : "#fffaf1"),
    ink = side ? "#fffaf1" : "#242423";
  return `<svg viewBox="0 0 44 44" aria-hidden="true" class="man" stroke="#191918" stroke-width="1.8" stroke-linejoin="round" fill="${fill}"><path d="${shapes[k]}"/><rect x="8" y="32" width="28" height="6" rx="2"/>${k === "K" ? '<path d="M22 2v11m-5-7h10" stroke-width="3"/>' : ""}${k === "N" ? '<circle cx="18" cy="13" r="1.9" stroke="none" fill="' + ink + '"/>' : ""}<path stroke="${ink}" stroke-width="2" d="${k === "B" ? "M22 16l5-6" : k === "N" ? "M25 13q5 6 4 14" : k === "R" ? "M16 18h12" : k === "P" ? "M16 27h12" : "M14 24h16"}"/></svg>`;
}
