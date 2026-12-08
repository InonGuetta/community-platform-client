import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import { NOW_PLAYING_VIDEO } from "../../layout/shellGeometry";

// A live copy of a video that is playing elsewhere on the page (D-149): each
// frame of the <video> is drawn on a canvas. The lesson keeps its one media
// element — nothing is loaded twice, there is no second sound to keep in step,
// and nothing is moved in the DOM, which would pause it — and while the big
// player is leaving the screen and the small one arriving, both show the
// picture. `getVideo` returns the element, or nothing while there is none.
const VideoMirror = ({ getVideo }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = getVideo();
    if (!canvas || !(video instanceof HTMLVideoElement)) return undefined;
    const context = canvas.getContext("2d");
    if (!context) return undefined;

    const draw = () => {
      if (video.readyState < 2 || !video.videoWidth) return;
      // Drawn at the size it is shown, not the file's: a 1080p copy for a
      // 320px window is work nobody sees.
      const width = Math.min(video.videoWidth, Math.round(NOW_PLAYING_VIDEO.md.width * (window.devicePixelRatio || 1)));
      const height = Math.round((width * video.videoHeight) / video.videoWidth);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.drawImage(video, 0, 0, width, height);
    };

    // Once per frame the video shows, where the browser can say so; otherwise
    // once per frame of the screen.
    const perVideoFrame = typeof video.requestVideoFrameCallback === "function";
    const request = (fn) => (perVideoFrame ? video.requestVideoFrameCallback(fn) : requestAnimationFrame(fn));
    const cancel = (id) => (perVideoFrame ? video.cancelVideoFrameCallback(id) : cancelAnimationFrame(id));
    let handle = 0;
    const loop = () => {
      draw();
      handle = request(loop);
    };
    draw();
    handle = request(loop);
    // A seek while paused shows a new frame too.
    video.addEventListener("seeked", draw);
    return () => {
      cancel(handle);
      video.removeEventListener("seeked", draw);
    };
  }, [getVideo]);

  return (
    <Box
      component="canvas"
      ref={canvasRef}
      aria-hidden="true"
      sx={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
    />
  );
};

export default VideoMirror;
