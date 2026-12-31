import Box from "@mui/material/Box";
import ParticipantTile from "./ParticipantTile";

// As square as the number of people allows, and never more than two across on a
// phone. Past what fits, the grid scrolls rather than shrinking everyone.
const ParticipantGrid = ({ streams, whole = false }) => {
  const columns = Math.min(5, Math.ceil(Math.sqrt(streams.length || 1)));
  return (
    <Box sx={{
      display: "grid",
      gridTemplateColumns: { xs: `repeat(${Math.min(2, columns)}, minmax(0, 1fr))`, sm: `repeat(${columns}, minmax(0, 1fr))` },
      gridAutoRows: "minmax(120px, 1fr)",
      gap: 1,
      width: "100%",
      height: "100%",
      overflowY: "auto",
    }}>
      {streams.map((peer) => <ParticipantTile key={peer.id} peer={peer} whole={whole} />)}
    </Box>
  );
};

export default ParticipantGrid;
