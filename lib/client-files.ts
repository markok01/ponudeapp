/** Vercel prevelik fajl odbije sam, stranicom koja nije JSON. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readReply(res: Response): Promise<any> {
  if (res.status === 413) {
    throw new Error("Fajl je prevelik. Najveća veličina je oko 4 MB.");
  }
  return res.json();
}

export function downloadExcelBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to begin the download before disposing the object URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
