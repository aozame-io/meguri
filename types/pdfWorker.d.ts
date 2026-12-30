// `with { type: 'file' }` で読むと、束ねたあとの置き場所（文字）になる
declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs' {
  const path: string;
  export default path;
}
