import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type FileKind = 'csv' | 'json';

const TYPES: Record<FileKind, { mimeType: string; UTI: string; pick: string[] }> = {
  csv: {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    pick: ['text/csv', 'text/comma-separated-values', 'text/plain'],
  },
  json: {
    mimeType: 'application/json',
    UTI: 'public.json',
    pick: ['application/json', 'text/plain'],
  },
};

/** Writes the text to a temporary file and opens the share sheet, where "Save to Files" keeps it. */
export async function shareFile(fileName: string, text: string, kind: FileKind): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: TYPES[kind].mimeType,
    UTI: TYPES[kind].UTI,
    dialogTitle: fileName,
  });
}

/** Lets the user pick a file and returns its text, or null if they cancelled. */
export async function pickFile(kind: FileKind): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: TYPES[kind].pick,
    copyToCacheDirectory: true,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return new File(result.assets[0].uri).text();
}
