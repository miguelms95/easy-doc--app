import { requireNativeModule } from 'expo';

export type PageSize = { width: number; height: number };

type DocRender = {
  /** The file name behind a content:// address. Android only. */
  displayName(uri: string): Promise<string | null>;
  /** Size of every page, in PDF points, as displayed (rotation applied). */
  getPages(uri: string): Promise<PageSize[]>;
  /** Renders one page to a PNG in the cache and returns its file URI. */
  renderPage(uri: string, index: number, widthPx: number): Promise<string>;
  /** Converts a .doc or .docx to a PDF in the cache. iOS only for now. */
  wordToPdf(uri: string): Promise<string>;
};

export default requireNativeModule<DocRender>('DocRender');
