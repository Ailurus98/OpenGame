import { icon } from "./art";
import { cover } from "./covers";

const root = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void>;
};
const doc = document as Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => Promise<void>;
};
const active = () =>
  !!(document.fullscreenElement || doc.webkitFullscreenElement);
const label = () => (active() ? "Exit fullscreen" : "Enter fullscreen");
export function screenButton() {
  return `<button type="button" class="circle displayMode" title="${label()}" aria-label="${label()}">${icon("expand")}</button>`;
}
export function askFullscreen(
  notify: (message: string) => void,
  promptOnLoad = true,
) {
  const prompt = document.createElement("dialog");
  prompt.id = "screenPrompt";
  prompt.setAttribute("aria-labelledby", "screenTitle");
  const available = !!(
    (document.fullscreenEnabled && root.requestFullscreen) ||
    root.webkitRequestFullscreen
  );
  prompt.innerHTML = `<div class="screenArt">${cover("superludo", "ludo")}</div><h2 id="screenTitle">Play in fullscreen?</h2><p>${available ? "Give the table more room. Use the expand button to switch back." : "This browser doesn’t support fullscreen here. You can still play in this window."}</p>${available ? '<button class="primary wide enterScreen">Enter fullscreen</button>' : ""}<button class="soft wide stayWindow">Continue in window</button>`;
  document.body.append(prompt);
  const update = () =>
    document
      .querySelectorAll<HTMLButtonElement>(".displayMode")
      .forEach((b) => {
        b.title = label();
        b.setAttribute("aria-label", label());
      });
  document.addEventListener("fullscreenchange", update);
  document.addEventListener("webkitfullscreenchange", update);
  async function toggle() {
    if (!available) {
      if (!prompt.open) prompt.showModal();
      return;
    }
    try {
      if (active())
        await (document.exitFullscreen || doc.webkitExitFullscreen!).call(
          document,
        );
      else
        await (root.requestFullscreen || root.webkitRequestFullscreen!).call(
          root,
        );
      update();
    } catch {
      notify("Fullscreen unavailable. You can keep playing here.");
    }
  }
  document.addEventListener("click", (e) => {
    const target = (e.target as Element).closest("button");
    if (target?.matches(".stayWindow")) prompt.close();
    if (target?.matches(".enterScreen,.displayMode")) {
      if (prompt.open) prompt.close();
      void toggle();
    }
  });
  const mobile =
    matchMedia("(max-width: 660px), (pointer: coarse)").matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (promptOnLoad && !mobile && !active()) prompt.showModal();
}
