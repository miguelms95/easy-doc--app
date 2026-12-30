import { Directory, File, Paths } from 'expo-file-system';
import DocRender from '../modules/doc-render';

export type Doc = { name: string; uri: string };
export type Signature = { base64: string; mime: 'image/png' | 'image/jpeg'; aspect: number };

const library = new Directory(Paths.document, 'library');
const signaturesFile = new File(Paths.document, 'signatures.json');

/** File type from its first bytes: names from other apps often lack an extension. */
function sniff(bytes: Uint8Array): 'pdf' | 'docx' | 'doc' | null {
  const head = Array.from(bytes.slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('');
  if (head === '25504446') return 'pdf';
  if (head === '504b0304') return 'docx';
  if (head === 'd0cf11e0') return 'doc';
  return null;
}

/** Copies a picked file into the app, converting Word files to PDF. */
export async function importDocument(sourceUri: string, name: string): Promise<Doc> {
  const bytes = await new File(sourceUri).bytes();
  const type = sniff(bytes);
  if (!type) throw new Error('Only PDF, .doc and .docx files can be opened.');

  library.create({ idempotent: true, intermediates: true });
  // Names from other apps can be whole paths, such as "raw:/storage/.../File.pdf".
  const title = name.split(/[/\\:]/).pop()!.replace(/\.(pdf|docx?)$/i, '') || 'Document';
  const target = new File(library, `${Date.now()}.pdf`);
  if (type === 'pdf') {
    target.write(bytes);
  } else {
    const word = new File(Paths.cache, `import.${type}`);
    word.create({ overwrite: true });
    word.write(bytes);
    await new File(await DocRender.wordToPdf(word.uri)).move(target);
  }
  return { name: title, uri: target.uri };
}

export function recentDocuments(names: Record<string, string>): Doc[] {
  if (!library.exists) return [];
  return library
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.name.endsWith('.pdf'))
    .sort((a, b) => b.name.localeCompare(a.name))
    .map((file) => ({ uri: file.uri, name: names[file.name] ?? 'Document' }));
}

// Names are keyed by file name because iOS moves the app container between installs.
const namesFile = new File(Paths.document, 'names.json');

export async function readNames(): Promise<Record<string, string>> {
  return namesFile.exists ? JSON.parse(await namesFile.text()) : {};
}

export async function saveName(doc: Doc) {
  const names = await readNames();
  names[doc.uri.split('/').pop()!] = doc.name;
  namesFile.write(JSON.stringify(names));
}

export async function readSignatures(): Promise<Signature[]> {
  return signaturesFile.exists ? JSON.parse(await signaturesFile.text()) : [];
}

export async function addSignature(signature: Signature) {
  const all = [signature, ...(await readSignatures())].slice(0, 4);
  signaturesFile.write(JSON.stringify(all));
}
