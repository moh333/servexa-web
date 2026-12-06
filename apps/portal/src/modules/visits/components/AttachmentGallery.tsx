import { useState } from 'react';
import { ImageOff, Trash2 } from 'lucide-react';
import {
  Button,
  Lightbox,
  Spinner,
  formatDateTime,
  interpolate,
  useLocale,
  type LightboxItem,
} from '@servexa/shared';
import { useAttachmentUrls } from '../hooks/useAttachmentUrls';
import type { VisitAttachment } from '../types';

interface AttachmentGalleryProps {
  visitId: number;
  attachments: readonly VisitAttachment[];
  onDelete?: (attachment: VisitAttachment) => void;
}

/**
 * Thumbnail grid over authenticated blobs. Object URLs are created and
 * revoked by useAttachmentUrls; this component never sees a file URL.
 */
export function AttachmentGallery({
  visitId,
  attachments,
  onDelete,
}: AttachmentGalleryProps) {
  const { locale, t } = useLocale();
  const td = t.portal.visits.detail;
  const { urls, failed } = useAttachmentUrls(visitId, attachments);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // The lightbox moves only between images that have loaded.
  const loaded = attachments.filter((a) => urls[a.id]);
  const items: LightboxItem[] = loaded.map((a) => ({
    key: a.id,
    src: urls[a.id] ?? '',
    alt: a.original_name,
    caption: a.uploaded_by_name
      ? `${a.original_name}\n${interpolate(td.uploadedBy, { name: a.uploaded_by_name })}`
      : a.original_name,
  }));

  return (
    <>
      <ul className="portal-visit-gallery">
        {attachments.map((attachment) => {
          const url = urls[attachment.id];
          const hasFailed = Boolean(failed[attachment.id]);
          return (
            <li key={attachment.id} className="portal-visit-gallery__item">
              {url ? (
                <button
                  type="button"
                  className="portal-visit-gallery__thumb"
                  onClick={() =>
                    setOpenIndex(loaded.findIndex((a) => a.id === attachment.id))
                  }
                  aria-label={interpolate(td.openAttachment, {
                    name: attachment.original_name,
                  })}
                >
                  <img src={url} alt="" loading="lazy" />
                </button>
              ) : (
                <div
                  className="portal-visit-gallery__thumb portal-visit-gallery__thumb--placeholder"
                  role={hasFailed ? 'img' : undefined}
                  aria-label={hasFailed ? td.attachmentLoadFailed : undefined}
                >
                  {hasFailed ? (
                    <ImageOff size={24} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Spinner size="sm" />
                  )}
                </div>
              )}
              <div className="portal-visit-gallery__meta">
                <span className="portal-visit-gallery__name" title={attachment.original_name}>
                  {attachment.original_name}
                </span>
                <span className="portal-visit-gallery__sub">
                  {attachment.uploaded_by_name
                    ? interpolate(td.uploadedBy, { name: attachment.uploaded_by_name })
                    : formatDateTime(attachment.created_at, locale)}
                </span>
              </div>
              {onDelete && attachment.can_delete ? (
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  className="portal-visit-gallery__delete"
                  icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => onDelete(attachment)}
                  aria-label={`${td.deleteAttachment}: ${attachment.original_name}`}
                />
              ) : null}
            </li>
          );
        })}
      </ul>

      <Lightbox
        items={items}
        index={openIndex}
        onIndexChange={setOpenIndex}
        onClose={() => setOpenIndex(null)}
        labels={t.portal.visits.lightbox}
      />
    </>
  );
}
