import { useCallback, useEffect, useRef, useState } from "react";

// Plays one person's media in one <video> or <audio>.
//
// It arrives in one of two forms: a stream (peer to peer, and our own preview),
// or tracks of the media server's library, which have to be attached through
// it — that is how it knows how large the tile is, and so what to send.
//
// Set in effects, never on every render: giving an element the stream it
// already has restarts it, and the room re-renders on every chat message.
//
// A browser plays sound only on a page its user has touched. Whoever opened the
// room by a link, or reloaded it, has not — so the refusal is noticed, the tile
// says so (`blocked`), and one press anywhere is enough.
export const useMediaElement = ({ stream, audioTrack, videoTrack }) => {
  const element = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const throughServer = audioTrack !== undefined || videoTrack !== undefined;

  const play = useCallback(() => {
    element.current?.play?.()?.then(
      () => setBlocked(false),
      (err) => { if (err?.name === "NotAllowedError") setBlocked(true); },
    );
  }, []);

  useEffect(() => {
    if (throughServer || !element.current) return;
    element.current.srcObject = stream ?? null;
    if (stream) play();
  }, [stream, throughServer, play]);

  useEffect(() => {
    const target = element.current;
    if (!target || !audioTrack) return undefined;
    audioTrack.attach(target);
    play();
    return () => { audioTrack.detach(target); };
  }, [audioTrack, play]);

  useEffect(() => {
    const target = element.current;
    if (!target || !videoTrack) return undefined;
    videoTrack.attach(target);
    play();
    return () => { videoTrack.detach(target); };
  }, [videoTrack, play]);

  useEffect(() => {
    if (!blocked) return undefined;
    const onPress = () => {
      // Refused, the library went on with the picture alone, on a muted element:
      // playing that again would succeed, and nobody would be heard.
      if (audioTrack && element.current) element.current.muted = false;
      play();
    };
    document.addEventListener("click", onPress);
    return () => document.removeEventListener("click", onPress);
  }, [blocked, audioTrack, play]);

  return { element, blocked };
};
