import axiosInstance from "../utilities/axiosInstance";

// The POSTs here start server-side work rather than creating a resource:
// trigger queues the whole pipeline, the others are on-demand AI passes over one
// lesson. They answer immediately; the result arrives
// through the status field the client polls on.
export const transcriptsApi = {
  // content: false — the chunks without their text (?content=0). A book's text
  // is megabytes; its page needs only where each chunk is.
  get: async (mediaId, { content = true } = {}) =>
    (await axiosInstance.get(`/transcripts/${mediaId}`, content ? undefined : { params: { content: 0 } })).data,

  // mode: "hybrid" (default) | "semantic" | "keyword" — fused on the server.
  search: async ({ q, mode = "hybrid" }) =>
    (await axiosInstance.get("/transcripts/search", { params: { q, mode } })).data,

  update: async (mediaId, payload) =>
    (await axiosInstance.put(`/transcripts/${mediaId}`, payload)).data,

  fixHebrew: async (mediaId) =>
    (await axiosInstance.post(`/transcripts/${mediaId}/fix-hebrew`)).data,

  keyPointHeadings: async (mediaId) =>
    (await axiosInstance.post(`/transcripts/${mediaId}/key-point-headings`)).data,

  // Read a printed book's pages off their pictures.
  scanBook: async (mediaId) =>
    (await axiosInstance.post(`/transcripts/${mediaId}/scan-book`)).data,

  // One scanned page: { width, height, lines }, or { lines: null } when it has
  // not been read.
  bookPage: async (mediaId, pageNumber) =>
    (await axiosInstance.get(`/transcripts/${mediaId}/pages/${pageNumber}`)).data,

  trigger: async (mediaId) =>
    (await axiosInstance.post(`/transcripts/${mediaId}/trigger`)).data,
};
