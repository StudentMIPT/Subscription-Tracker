import * as DocumentPicker from 'expo-document-picker';

export type FileKind = 'csv' | 'json';

const MIME: Record<FileKind, string> = { csv: 'text/csv', json: 'application/json' };

/** In the browser the file is downloaded instead of shared. */
export async function shareFile(fileName: string, text: string, kind: FileKind): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: MIME[kind] }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export async function pickFile(kind: FileKind): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: [MIME[kind], 'text/plain'] });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return asset.file ? asset.file.text() : (await fetch(asset.uri)).text();
}
