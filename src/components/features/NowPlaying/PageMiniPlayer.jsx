import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import BarBody from "./BarBody";
import VideoMirror from "./VideoMirror";
import { SKIP_SECONDS } from "../MediaPlayer/usePlayback";
import { mediaTypes } from "../../../utilities/constant";
import { NOW_PLAYING_VIDEO, PAGE_PLAYER_VARS } from "../../layout/shellGeometry";

// The lesson page's own player, small, at the foot of the screen (D-149): the
// bottom player's bar, driving the player that has been scrolled away. Where it
// stands is usePageMiniPlayer's, through the variable below: 0 is wholly under
// the screen's edge, 1 wholly above it. It slides; it never fades.
//
// In <body>, not where the player is: the page's column is animated between
// routes, and a transformed ancestor would pin "fixed" to itself.

const hiddenPart = (windowHeight) =>
  `translateY(calc((1 - var(${PAGE_PLAYER_VARS.shown}, 0)) * (100% + ${windowHeight}px)))`;

const PageMiniPlayer = ({ media, transcript, playback, getVideo, onExpand, onClose }) => {
  const { t } = useTranslation("media");
  const isVideo = media.media_type === mediaTypes.video;
  return createPortal(
    <BarBody
      item={media}
      transcript={transcript}
      picture={isVideo ? <VideoMirror getVideo={getVideo} /> : null}
      playing={playback.playing}
      togglePlay={playback.togglePlay}
      shownPosition={playback.shownPosition}
      duration={playback.duration}
      scrub={playback.scrub}
      commitScrub={playback.commitScrub}
      volume={playback.volume}
      muted={playback.muted}
      handleVolumeChange={playback.handleVolumeChange}
      handleToggleMute={playback.handleToggleMute}
      playbackRate={playback.playbackRate}
      setPlaybackRate={playback.setPlaybackRate}
      skipBack={() => playback.seekBy(-SKIP_SECONDS)}
      skipForward={() => playback.seekBy(SKIP_SECONDS)}
      expand={onExpand}
      expandLabel={t("bar.toPlayer")}
      close={onClose}
      sx={{ transform: { xs: hiddenPart(0), md: hiddenPart(isVideo ? NOW_PLAYING_VIDEO.md.height : 0) } }}
    />,
    document.body
  );
};

export default PageMiniPlayer;
