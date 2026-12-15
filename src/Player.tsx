import { useState, useRef, useEffect } from "react";
import {
  Music2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ArrowRight,
  Volume2,
} from "lucide-react";
import { trackRows, type Favorite } from "./lab";

export function playlist(items: Favorite[]) {
  return items
    .filter((f) => f.kind === "album")
    .flatMap((album) =>
      trackRows(album.tracks).map((t, i) => ({
        ...t,
        album,
        key: album.id + ":" + i,
      })),
    )
    .filter((t) => t.url);
}
function time(n: number) {
  return Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
}
export function Player({
  request,
  queue,
  current,
  play,
  albums,
  open,
  go,
  home,
}) {
  const volume = useRef(1),
    lastRequest = useRef(0);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [at, setAt] = useState(0),
    [duration, setDuration] = useState(0),
    [error, setError] = useState("");
  const index = queue.findIndex((t) => t.key === current);
  const track = queue[Math.max(0, index)];
  const album =
    track?.album ||
    albums.find((a) => a.kind === "album" && a.featured) ||
    albums.find((a) => a.kind === "album");
  const start = () => {
    const el = ref.current;
    if (!el) return;
    setError("");
    el.play().catch((e) => {
      if (e.name !== "AbortError" && ref.current === el)
        setError("无法播放，请检查音频直链");
    });
  };
  const move = (step) =>
    play(queue[(Math.max(0, index) + step + queue.length) % queue.length].key);
  useEffect(() => {
    setAt(ref.current?.currentTime || 0);
    setDuration(
      Number.isFinite(ref.current?.duration) ? ref.current.duration : 0,
    );
    setError("");
    setPlaying(!!ref.current && !ref.current.paused);
    if (ref.current) ref.current.volume = volume.current;
    if (index >= 0 && request !== lastRequest.current) start();
    lastRequest.current = request;
  }, [track?.key, track?.url, current, request]);
  if (!album && !home) return null;
  return (
    <div className="player">
      <button
        className="bare now"
        onClick={() =>
          home || !album ? go(12) : open({ mode: "favoriteDetail", p: album })
        }
      >
        {album?.photo ? <img src={album.photo} alt="" /> : <Music2 />}
        <div>
          <strong>{track?.title || album?.title || "兴趣收藏"}</strong>
          <small>
            {error || album?.subtitle || (!album ? "去爱好实验室看看" : "")}
          </small>
        </div>
      </button>
      {track ? (
        <>
          <audio
            key={track.key + track.url}
            ref={ref}
            preload="none"
            src={track.url}
            onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
            onDurationChange={(e) =>
              setDuration(
                Number.isFinite(e.currentTarget.duration)
                  ? e.currentTarget.duration
                  : 0,
              )
            }
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => queue.length > 1 && move(1)}
            onError={() => setError("音频不可用，请检查直链")}
          />
          <div className="transport">
            {queue.length > 1 && (
              <button className="bare" title="上一首" onClick={() => move(-1)}>
                <SkipBack />
              </button>
            )}
            <button
              className="bare"
              title={playing ? "暂停" : "播放"}
              onClick={() =>
                playing
                  ? ref.current.pause()
                  : index < 0
                    ? play(track.key)
                    : start()
              }
            >
              {playing ? <Pause /> : <Play />}
            </button>
            {queue.length > 1 && (
              <button className="bare" title="下一首" onClick={() => move(1)}>
                <SkipForward />
              </button>
            )}
          </div>
          <div className="seek">
            <small>{time(at)}</small>
            <input
              aria-label="播放进度"
              type="range"
              value={at}
              step=".1"
              min={0}
              max={duration}
              disabled={!duration}
              onChange={(e) => (ref.current.currentTime = +e.target.value)}
            />
            <small>{time(duration)}</small>
          </div>
          <div className="volume">
            <Volume2 />
            <input
              type="range"
              aria-label="音量"
              min={0}
              max={1}
              step=".01"
              defaultValue={volume.current}
              onChange={(e) =>
                (ref.current.volume = volume.current = +e.target.value)
              }
            />
          </div>
        </>
      ) : (
        <button
          className="link"
          onClick={() =>
            home ? go(12) : open({ mode: "favoriteDetail", p: album })
          }
        >
          {home ? "爱好实验室" : "查看专辑"}
          <ArrowRight />
        </button>
      )}
    </div>
  );
}
