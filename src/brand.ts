// Only the private build supplies a custom title. Storage keys stay unchanged.
const customName = document.querySelector("title[data-brand]")?.textContent;
export const siteName = customName || "ElectroLab";
export const labName = customName || "我的电子实验室";
