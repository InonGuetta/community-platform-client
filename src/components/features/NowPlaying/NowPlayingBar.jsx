import ReactPlayer from "react-player";
import TypeAccent from "../TypeAccent/TypeAccent";
import BarBody from "./BarBody";
import useNowPlayingBar from "./useNowPlayingBar";
import { mediaTypes } from "../../../utilities/constant";

// The bottom player (D-145): a lesson started from the archive's hero plays in
// a bar along the foot of the screen while the reader goes on browsing — one
// row, like a music app's "now playing" bar. Mounted once, in App, so it
// survives every route change inside the shell; what is in it is the
// nowPlaying slice. How it looks is BarBody.
//
// The bar is drawn in the lesson's type accent (TypeAccent, D-146): a recording
// in the site's blue, a video in orange.

// `closeHere`: App's word that this screen has no room for it (a live
// session's room) — the bar closes, saving where it was.
const NowPlayingBar = ({ closeHere = false }) => {
  const { url, playerRef, playerEvents, ...bar } = useNowPlayingBar({ closeHere });
  if (!bar.item) return null;
  return (
    <TypeAccent type={bar.item.media_type}>
      <BarBody
        {...bar}
        picture={
          <ReactPlayer
            ref={playerRef}
            url={url}
            width="100%"
            height="100%"
            controls={false}
            playing={bar.playing}
            volume={bar.volume}
            muted={bar.muted}
            playbackRate={bar.playbackRate}
            {...playerEvents}
            // An <audio> for a recording, as on the lesson page (PRD MOB-3): a
            // phone pauses a video when the screen locks.
            config={{ file: { forceAudio: bar.item.media_type !== mediaTypes.video } }}
          />
        }
      />
    </TypeAccent>
  );
};

export default NowPlayingBar;
