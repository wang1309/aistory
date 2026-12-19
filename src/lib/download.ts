export function downloadTextFile(text: string, filename: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function sanitizeExportFilename(title: string, fallback = "export") {
  return (title || fallback).replace(/[^\w一-鿿]/g, "_").slice(0, 40) || fallback;
}
