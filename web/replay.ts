let previous = "";
export function replay(
  id: string,
  shot?: { seq: number; frames?: number[][] },
) {
  const key = id + ":" + (shot?.seq || 0);
  if (key === previous) return;
  previous = key;
  const frames = shot?.frames;
  if (!frames?.length || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  requestAnimationFrame((start) => {
    const svg = document.querySelector<SVGSVGElement>(".felt");
    if (!svg) return;
    const balls = Array.from(svg.querySelectorAll<SVGGElement>("g"));
    const groups = new Map(balls.map((b) => [Number(b.dataset.ball), b]));
    const end = balls.map(
      (b) => [b.style.display, b.getAttribute("transform")!] as const,
    );
    const area = svg.closest<HTMLElement>(".table")!;
    area.classList.add("replaying");
    area.inert = true;
    const animate = (now: number) => {
      if (!svg.isConnected) return;
      const frame = frames[Math.floor((now - start) * 0.035)];
      if (!frame) {
        balls.forEach((b, i) => {
          b.style.display = end[i][0];
          b.setAttribute("transform", end[i][1]);
        });
        area.inert = false;
        area.classList.remove("replaying");
        return;
      }
      balls.forEach((b) => (b.style.display = "none"));
      for (let i = 0; i < frame.length; i += 3) {
        const b = groups.get(frame[i]);
        if (!b) continue;
        b.style.display = "";
        b.setAttribute(
          "transform",
          `translate(${frame[i + 1]} ${frame[i + 2]})`,
        );
      }
      requestAnimationFrame(animate);
    };
    animate(start);
  });
}
