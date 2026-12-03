// The browser's side of a backup: handing the file to the person.

export function downloadBackup(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Browsers only allow sharing some kinds of file. JSON is tried first, then plain text.
function shareableFile(text: string, fileName: string): File | null {
  for (const type of ['application/json', 'text/plain']) {
    const file = new File([text], fileName, { type });
    if (navigator.canShare?.({ files: [file] })) return file;
  }
  return null;
}

export function canShareBackup(): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  return shareableFile('{}', 'test.json') !== null;
}

// Opens the phone's share sheet. It answers false when the sheet was closed without sharing.
export async function shareBackup(text: string, fileName: string): Promise<boolean> {
  const file = shareableFile(text, fileName);
  if (!file) throw new Error('This browser cannot share files');
  try {
    await navigator.share({ files: [file], title: fileName });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    throw error;
  }
}