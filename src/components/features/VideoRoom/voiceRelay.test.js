import { describe, expect, it } from "vitest";
import { createVoiceRelay } from "./voiceRelay";

// Who hears whom when the lecturer's browser passes the voices on (PRD LIVE-9),
// with the audio engine replaced: a mix is the list of what is connected to it.

const build = () => {
  const contexts = [];
  class FakeContext {
    constructor() { this.state = "suspended"; contexts.push(this); }
    resume() { this.state = "running"; }
    close() { this.state = "closed"; }
    createMediaStreamDestination() {
      const heard = new Set();
      return { heard, stream: { getAudioTracks: () => [{ heard }] } };
    }
    createMediaStreamSource({ id }) {
      let into;
      return { connect: (destination) => { into = destination.heard.add(id); }, disconnect: () => into.delete(id) };
    }
  }
  return { relay: createVoiceRelay({ AudioContextCtor: FakeContext }), contexts };
};
const stream = (id) => ({ id, getAudioTracks: () => [{}] });
const voice = (id) => ({ id, stream: stream(id) });
const heardBy = (relay, id) => {
  const track = relay.trackFor(id);
  return track && [...track.heard].sort();
};

describe("passing a speaker's voice on", () => {
  it("lets everyone hear the lecturer and the speaker, and gives the speaker no echo of their own", () => {
    const { relay, contexts } = build();
    relay.sync(stream("microphone"), [voice("a")]);
    expect(heardBy(relay, "listener")).toEqual(["a", "microphone"]);
    expect(relay.trackFor("a")).toBe(null); // the microphone as it is
    expect(contexts[0].state).toBe("running");
  });

  it("lets two speakers hear each other, on one audio engine", () => {
    const { relay, contexts } = build();
    const microphone = stream("microphone");
    const [a, b] = [voice("a"), voice("b")];
    relay.sync(microphone, [a, b]);
    expect(heardBy(relay, "listener")).toEqual(["a", "b", "microphone"]);
    expect(heardBy(relay, "a")).toEqual(["b", "microphone"]);
    expect(heardBy(relay, "b")).toEqual(["a", "microphone"]);

    relay.sync(microphone, [b]);
    expect(heardBy(relay, "a")).toEqual(["b", "microphone"]); // a listener again
    expect(relay.trackFor("b")).toBe(null);
    expect(contexts).toHaveLength(1);
  });

  it("goes back to the microphone when nobody has the floor, and starts anew for the next", () => {
    const { relay, contexts } = build();
    relay.sync(stream("microphone"), [voice("a")]);
    relay.sync(stream("microphone"), []);
    expect(relay.trackFor("listener")).toBe(null);
    expect(contexts[0].state).toBe("closed");
    relay.sync(stream("microphone"), [voice("b")]);
    expect(heardBy(relay, "listener")).toEqual(["b", "microphone"]);
  });
});
