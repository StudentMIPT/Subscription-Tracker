import * as DocumentPicker from 'expo-document-picker';

/** In the browser the CSV is downloaded instead of shared. */
export async function shareCsv(fileName: string, csv: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export async function pickCsv(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/plain'] });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return asset.file ? asset.file.text() : (await fetch(asset.uri)).text();
}
