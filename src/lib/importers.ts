import { parseHtmlConversation, parseJsonConversations, parseTextConversation, type Conversation } from "./analyze";

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 500;
const MAX_EXPANDED_BYTES = 100 * 1024 * 1024;
const acceptedExtensions = /\.(json|zip|html?|txt)$/i;

export async function importConversationFile(file: File): Promise<Conversation[]> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("That file is over 100 MB. Please choose a smaller export.");
  }
  if (!acceptedExtensions.test(file.name)) {
    throw new Error("Unsupported file type. Choose a JSON, ZIP, HTML, or TXT export.");
  }
  if (/\.zip$/i.test(file.name)) {
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(file);
    const candidateFiles = Object.values(zip.files)
      .filter((entry) => !entry.dir && /\.(json|html?)$/i.test(entry.name) && !/(^|\/)__MACOSX\//i.test(entry.name));
    if (candidateFiles.length > MAX_ZIP_ENTRIES) {
      throw new Error("This ZIP contains too many conversation files. Please choose a smaller export.");
    }
    let expandedBytes = 0;
    for (const entry of candidateFiles) {
      const metadata = (entry as typeof entry & { _data?: { uncompressedSize?: number } })._data;
      if (!metadata || !Number.isFinite(metadata.uncompressedSize)) {
        throw new Error("We couldn't verify the sizes of files in this ZIP. Please choose an uncompressed export.");
      }
      expandedBytes += metadata.uncompressedSize ?? 0;
      if (expandedBytes > MAX_EXPANDED_BYTES) {
        throw new Error("This ZIP expands beyond 100 MB. Please choose a smaller export.");
      }
    }
    const conversations: Conversation[] = [];
    for (const entry of candidateFiles) {
      const content = await entry.async("string");
      conversations.push(...parseFileContent(content, entry.name));
    }
    return conversations;
  }
  return parseFileContent(await file.text(), file.name);
}

function parseFileContent(content: string, filename: string): Conversation[] {
  if (/\.html?$/i.test(filename)) return parseHtmlConversation(content, filename);
  if (/\.txt$/i.test(filename)) return parseTextConversation(content, filename);
  try {
    return parseJsonConversations(JSON.parse(content.replace(/^\uFEFF/, "")));
  } catch (error) {
    throw new Error("We couldn't read this export as JSON. Try the original provider export file.");
  }
}
