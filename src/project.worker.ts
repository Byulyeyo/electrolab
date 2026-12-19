import { parseProject } from "./epro";

self.onmessage = ({ data }: MessageEvent<Uint8Array>) => {
  try {
    self.postMessage({ board: parseProject(data) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "工程无法读取",
    });
  }
};
