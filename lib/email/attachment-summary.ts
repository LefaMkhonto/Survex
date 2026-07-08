export type AttachmentSummaryKind = "image" | "document";

export interface AttachmentSummaryItem {
  name: string;
  kind: AttachmentSummaryKind;
}

export function buildAttachmentSummary(
  items: AttachmentSummaryItem[],
): string | null {
  const images = items.filter((item) => item.kind === "image");
  const documents = items.filter((item) => item.kind === "document");

  if (images.length === 0 && documents.length === 0) {
    return null;
  }

  const parts: string[] = [];

  if (images.length === 1) {
    parts.push("an image");
  } else if (images.length > 1) {
    parts.push(`${images.length} images`);
  }

  if (documents.length === 1) {
    parts.push(`a document (${documents[0].name})`);
  } else if (documents.length > 0 && documents.length <= 3) {
    parts.push(
      `${documents.length} documents (${documents
        .map((doc) => doc.name)
        .join(", ")})`,
    );
  } else if (documents.length > 3) {
    parts.push(`${documents.length} documents`);
  }

  const joined = parts.length === 2 ? `${parts[0]} and ${parts[1]}` : parts[0];

  return `Also sent ${joined}.`;
}
